// server/index.js

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");
const rateLimit = require("express-rate-limit");
const { validateEnv, getSafeStartupSummary, config } = require("./config/env");

// Enforce comprehensive environment validation on startup (Phase 10 Parts 2, 3, 4, 6)
if (process.env.NODE_ENV !== "test") {
  validateEnv(process.env, { exitOnError: true });
}

const securityHeaders = require("./middleware/securityHeaders");
const requestId = require("./middleware/requestId");
const { databaseReady } = require("./middleware/databaseReady");

const healthRoutes = require("./routes/health");
const authRoutes = require("./routes/auth");
const blogRoutes = require("./routes/blogs");
const generateBlogRoute = require("./routes/generateBlog");
const articleRoutes = require("./modules/articles/article.routes");
const categoryRoutes = require("./routes/categories");
const moderationRoutes = require("./routes/moderation");
const publicRoutes = require("./routes/public");
const organizationRoutes = require("./routes/organizations");
const adminOrganizationRoutes = require("./routes/adminOrganizations");
const mediaRoutes = require("./routes/media");
const plansRoutes = require("./routes/plans");
const subscriptionsRoutes = require("./routes/subscriptions");
const usageRoutes = require("./routes/usage");
const adminPlansRoutes = require("./routes/adminPlans");
const adminSubscriptionsRoutes = require("./routes/adminSubscriptions");
const adminAdvertisingRoutes = require("./routes/adminAdvertising");
const adminUsersRoutes = require("./routes/adminUsers");
const publicAdsRoutes = require("./routes/publicAds");
const contactRoutes = require("./routes/contact");
const adminContactRoutes = require("./routes/adminContact");
const aiAssistantRoutes = require("./modules/aiAssistant/aiAssistant.routes");

const seoMeta = require("./utils/seoMeta");
const Article = require("./models/Article");
const Category = require("./models/Category");
const Organization = require("./models/Organization");
const User = require("./models/User");
const { ARTICLE_STATUSES } = require("./domain/articleStatus");

const app = express();

// Trust single reverse proxy hop (Nginx) for accurate client IP resolution & rate limiting
app.set("trust proxy", 1);

// Security Headers (Phase 10 Part 11)
app.use(securityHeaders);

// Unique Request ID Tracking (Phase 10 Part 42)
app.use(requestId);

// Rate Limiters
const isTest = process.env.NODE_ENV === "test";

const generalLimiter = isTest
  ? (req, res, next) => next()
  : rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: "Too many requests from this IP, please try again later." },
    });

const authLimiter = isTest
  ? (req, res, next) => next()
  : rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 20,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: "Too many authentication attempts, please try again later." },
    });

const aiLimiter = isTest
  ? (req, res, next) => next()
  : rateLimit({
      windowMs: 60 * 60 * 1000, // 1 hour
      max: 25,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: "Too many AI generation requests, please try again later." },
    });

// Configurable CORS (Phase 10 Part 12)
const configuredOrigins = config.cors.allowedOrigins;

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (such as mobile apps, curl, server-to-server, or same-origin)
    if (!origin || configuredOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error("CORS policy violation: origin not allowed"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Request-ID"],
};

// Middleware
app.use(cors(corsOptions));

// Input Size Limits (Phase 10 Part 15) - protect against uncontrolled payload memory ingestion
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

// Apply rate limiters to specific endpoints
if (process.env.NODE_ENV !== "test") {
  app.use("/api/", generalLimiter);
  app.use("/api/auth/login", authLimiter);
  app.use("/api/auth/signup", authLimiter);
  app.use("/api/auth/admin", authLimiter);
  app.use("/api/generate-blog", aiLimiter);
}

// Serve uploaded images (legacy Blog uploads preserved untouched)
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
// Serve local media during development (Part 22)
app.use("/media-dev", express.static(path.join(__dirname, "media-dev")));

// Serve persistent VPS disk media storage (Phase 10.18)
const vpsMediaRoot = process.env.LOCAL_MEDIA_PATH
  ? path.resolve(process.env.LOCAL_MEDIA_PATH)
  : path.join(__dirname, "media-dev");

app.use("/media", express.static(vpsMediaRoot, {
  maxAge: "30d",
  immutable: false,
  dotfiles: "ignore",
  fallthrough: true
}));

const nestedVpsMediaDir = path.join(vpsMediaRoot, "media");
if (fs.existsSync(nestedVpsMediaDir)) {
  app.use("/media", express.static(nestedVpsMediaDir, {
    maxAge: "30d",
    immutable: false,
    dotfiles: "ignore",
    fallthrough: true
  }));
}

// Health & Readiness Endpoints (Phase 10 Parts 7 & 8)
app.use("/api", healthRoutes);

// Database Outage Protection Middleware (Phase 10.17)
app.use("/api", databaseReady);

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/blogs", blogRoutes);
app.use("/api/generate-blog", generateBlogRoute);
app.use("/api/articles", articleRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/moderation", moderationRoutes);
app.use("/api/public", publicRoutes);
app.use("/api/organizations", organizationRoutes);
app.use("/api/admin/organizations", adminOrganizationRoutes);
app.use("/api/media", mediaRoutes);
app.use("/api/plans", plansRoutes);
app.use("/api/subscriptions", subscriptionsRoutes);
app.use("/api/usage", usageRoutes);
app.use("/api/admin/plans", adminPlansRoutes);
app.use("/api/admin/subscriptions", adminSubscriptionsRoutes);
app.use("/api/admin/advertising", adminAdvertisingRoutes);
app.use("/api/admin/users", adminUsersRoutes);
app.use("/api/admin/contact", adminContactRoutes);
app.use("/api/public/ads", publicAdsRoutes);
app.use("/api/contact", contactRoutes);
// AI writing assistant (feature-flagged: AI_ASSISTANT_ENABLED, off by default)
app.use("/api/ai", aiAssistantRoutes);

// Root sitemap and robots.txt (served directly with 200 OK for crawlers)
app.get("/sitemap.xml", (req, res, next) => {
  req.url = "/sitemap.xml";
  publicRoutes(req, res, next);
});
app.get("/robots.txt", (req, res, next) => {
  req.url = "/robots.txt";
  publicRoutes(req, res, next);
});

// Serve frontend for production
const distPath = path.join(__dirname, "../client/dist");
const buildPath = path.join(__dirname, "../client/build");
const clientBuildPath = fs.existsSync(distPath) ? distPath : buildPath;

if (fs.existsSync(clientBuildPath)) {
  app.use(express.static(clientBuildPath));
  app.get("*", async (req, res, next) => {
    if (
      req.path.startsWith("/api/") ||
      req.path.startsWith("/media/") ||
      req.path.startsWith("/media-dev/") ||
      req.path.startsWith("/uploads/")
    ) {
      return next();
    }

    const indexPath = path.join(clientBuildPath, "index.html");
    try {
      const rawHtml = fs.readFileSync(indexPath, "utf8");
      const baseUrl = (process.env.SITE_URL || process.env.BASE_URL || "https://www.8bloggen.com").replace(/\/+$/, "");
      const isDbReady = mongoose.connection?.readyState === 1;

      let seoData = null;
      const articleMatch = req.path.match(/^\/articles\/([a-zA-Z0-9_-]+)/);
      const categoryMatch = req.path.match(/^\/category\/([a-zA-Z0-9_-]+)/);
      const orgMatch = req.path.match(/^\/organizations\/([a-zA-Z0-9_-]+)/);
      const contribMatch = req.path.match(/^\/contributors\/([a-zA-Z0-9_-]+)/);

      if (articleMatch && (isDbReady || Article.findOne !== mongoose.Model.findOne)) {
        const slug = articleMatch[1].toLowerCase().trim();
        const article = await Article.findOne({ slug, status: ARTICLE_STATUSES.PUBLISHED })
          .populate("categoryId", "name slug key")
          .populate("contributorId", "_id name avatar bio location slug")
          .populate("organizationId", "_id name slug logo description website location verificationStatus")
          .populate("publishedRevisionId");
        if (article && article.publishedRevisionId) {
          seoData = seoMeta.buildArticleSeo(article, baseUrl);
        }
      } else if (categoryMatch && (isDbReady || Category.findOne !== mongoose.Model.findOne)) {
        const catSlug = categoryMatch[1].toLowerCase().trim();
        const cat = await Category.findOne({ slug: catSlug, isActive: true });
        if (cat) {
          const page = parseInt(req.query.page, 10) || 1;
          seoData = seoMeta.buildCategorySeo(cat, page, baseUrl);
        }
      } else if (orgMatch && (isDbReady || Organization.findOne !== mongoose.Model.findOne)) {
        const orgSlug = orgMatch[1].toLowerCase().trim();
        const org = await Organization.findOne({ slug: orgSlug, status: "ACTIVE" });
        if (org) {
          seoData = seoMeta.buildOrganizationSeo(org, baseUrl);
        }
      } else if (contribMatch && (isDbReady || User.findOne !== mongoose.Model.findOne)) {
        const contribParam = contribMatch[1];
        let user = null;
        if (contribParam.match(/^[0-9a-fA-F]{24}$/)) {
          user = await User.findById(contribParam).select("_id name avatar bio location slug");
        }
        if (!user) {
          user = await User.findOne({ slug: contribParam.toLowerCase() }).select("_id name avatar bio location slug");
        }
        if (user) {
          seoData = seoMeta.buildContributorSeo(user, baseUrl);
        }
      } else if (req.path === "/" || req.path === "") {
        seoData = seoMeta.buildHomepageSeo(baseUrl);
      }

      if (seoData) {
        const injected = seoMeta.injectMetaIntoHtml(rawHtml, seoData);
        return res.type("html").send(injected);
      }

      return res.sendFile(indexPath);
    } catch {
      return res.sendFile(indexPath);
    }
  });
}

// Central Error Handler (Phase 10 Parts 9, 42, 43)
app.use((err, req, res, next) => {
  const reqId = req.id || "unknown";

  if (err.message && err.message.includes("CORS")) {
    return res.status(403).json({ error: err.message, requestId: reqId });
  }
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ error: "File size exceeds the allowable limit.", requestId: reqId });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Request payload exceeds size limit (2MB max).", requestId: reqId });
  }
  if (err.message && err.message.includes("File type not allowed")) {
    return res.status(400).json({ error: err.message, requestId: reqId });
  }

  // Safe server logging with request ID
  console.error(`[Error] Request ID ${reqId}:`, err.message || err);

  // In production, do not leak internal stack traces or database error structures
  const isProd = process.env.NODE_ENV === "production";
  res.status(err.status || 500).json({
    error: isProd ? "Internal server error." : (err.message || "Internal server error."),
    requestId: reqId
  });
});

// Start Server when run directly
let activeServer = null;
let isShuttingDown = false;
let signalsRegistered = false;

/**
 * Graceful Shutdown Handler (Phase 10 Part 17 & Phase 10.17)
 * Re-entrant safe: guards against duplicate execution on repeated signals.
 */
const gracefulShutdown = (signal, options = {}) => {
  if (isShuttingDown) {
    console.log(`[Shutdown] Received ${signal}, but shutdown is already in progress. Ignoring duplicate signal.`);
    return Promise.resolve(false);
  }
  isShuttingDown = true;
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);

  return new Promise((resolve) => {
    const timeoutMs = options.timeoutMs || 10000;
    const forceExitTimer = setTimeout(() => {
      console.error("Graceful shutdown timeout exceeded. Forcing exit.");
      if (!options.noExit) {
        process.exit(1);
      }
      resolve(false);
    }, timeoutMs);
    forceExitTimer.unref();

    const closeDb = async () => {
      try {
        if (mongoose.connection && mongoose.connection.readyState !== 0) {
          await mongoose.connection.close(false);
          console.log("MongoDB connection closed.");
        }
      } catch (err) {
        console.error("Error closing MongoDB connection:", err.message || err);
      }
    };

    if (activeServer && activeServer.listening) {
      if (typeof activeServer.closeIdleConnections === "function") {
        activeServer.closeIdleConnections();
      }

      activeServer.close(async (err) => {
        if (err) {
          console.error("Error closing HTTP server:", err.message || err);
        } else {
          console.log("HTTP server closed.");
        }
        await closeDb();
        clearTimeout(forceExitTimer);
        if (!options.noExit) {
          process.exit(err ? 1 : 0);
        }
        resolve(true);
      });
    } else {
      closeDb().then(() => {
        clearTimeout(forceExitTimer);
        if (!options.noExit) {
          process.exit(0);
        }
        resolve(true);
      });
    }
  });
};

function registerSignalHandlers() {
  if (signalsRegistered) return;
  signalsRegistered = true;

  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));
}

/**
 * Database-Aware Server Startup (Phase 10.17)
 *
 * - In production: strictly awaits MongoDB connection before opening HTTP listener.
 * - If production MongoDB connection fails: fails fast and exits without opening port.
 * - In development: attempts connection, but allows server to proceed if offline.
 * - Runs stalled submission recovery job only after database connects.
 */
async function startServer(options = {}) {
  // Prevent opening duplicate listeners if server is already active
  if (activeServer && activeServer.listening) {
    return activeServer;
  }

  const port = options.port || config.port;
  const isProduction = options.isProduction !== undefined ? options.isProduction : config.isProduction;
  const mongoUri = options.mongoUri !== undefined ? options.mongoUri : config.mongoUri;
  const exitOnError = options.exitOnError !== undefined ? options.exitOnError : !options.noExit;

  console.log(getSafeStartupSummary({ ...config, port, isProduction }));

  let dbConnected = false;

  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: options.timeoutMS || 5000,
        autoIndex: !isProduction
      });
      console.log("✅ Connected to MongoDB");
      dbConnected = true;

      // Stalled submissions recovery runs only after connection succeeds
      try {
        const verificationJobService = require("./modules/verification/verificationJob.service");
        await verificationJobService.recoverStalledSubmissions();
      } catch (err) {
        console.error("Failed to recover stalled submissions on startup:", err.message || err);
      }
    } catch (err) {
      console.error("❌ MongoDB connection error:", err.message || "Connection failed");
      if (isProduction) {
        console.error("FATAL: Cannot start in production without database connectivity.");
        if (exitOnError) {
          process.exit(1);
        }
        throw err;
      }
      console.warn("⚠️ Continuing server startup in development without active database connectivity.");
    }

    mongoose.connection.on("error", (err) => {
      console.error("MongoDB runtime error:", err.message || err);
    });

    mongoose.connection.on("disconnected", () => {
      console.warn("⚠️ MongoDB disconnected.");
    });
  } else {
    console.warn("⚠️ MONGO_URI is not defined.");
    if (isProduction) {
      console.error("FATAL: Cannot start in production without MONGO_URI.");
      if (exitOnError) {
        process.exit(1);
      }
      throw new Error("MONGO_URI is mandatory in production.");
    }
  }

  // Open HTTP Listener
  return new Promise((resolve, reject) => {
    activeServer = app.listen(port, () => {
      console.log(`🚀 Server running on http://localhost:${port}`);
      registerSignalHandlers();
      resolve(activeServer);
    });

    activeServer.on("error", (err) => {
      console.error("HTTP server listener error:", err.message || err);
      reject(err);
    });
  });
}

// Start Server when run directly
if (require.main === module) {
  startServer().catch((err) => {
    console.error("Startup fatal error:", err.message || err);
    process.exit(1);
  });
}

// Export app and lifecycle controls
app.startServer = startServer;
app.gracefulShutdown = gracefulShutdown;
app.getActiveServer = () => activeServer;
app.setActiveServerForTesting = (s) => { activeServer = s; };
app.resetShutdownStateForTesting = () => { isShuttingDown = false; };
app.getIsShuttingDown = () => isShuttingDown;

module.exports = app;
