// server/config/env.js

/**
 * 8bloggen - Centralized Environment Configuration & Runtime Validation (Phase 10)
 * 
 * Centralizes all environment variables across Core, Database, Authentication,
 * CORS, AI, Media Storage, and Public Site.
 * 
 * Provides strict startup validation, rejecting insecure or incomplete
 * configurations before accepting HTTP traffic.
 */

require("dotenv").config();
const path = require("path");

const KNOWN_PLACEHOLDER_SECRETS = [
  "your_jwt_secret",
  "your-secret-key",
  "your_jwt_secret_here",
  "your_strong_jwt_secret_here",
  "PASTE_THE_GENERATED_SECRET_HERE",
  "your_admin_secret_key_here",
  "secret",
  "changeme",
  "test-secret-key-for-8bloggen-security-testing"
];

const DEFAULT_ORIGINS = [
  "https://www.8bloggen.com",
  "https://8bloggen.com",
  "http://localhost:5173",
  "http://localhost:3000",
  "http://localhost:5000"
];

/**
 * Validates environment variables and returns a structured configuration object.
 * 
 * @param {Object} rawEnv - Environment variables (defaults to process.env)
 * @param {Object} options - Validation options { exitOnError: boolean, throwOnError: boolean }
 * @returns {{ isValid: boolean, errors: string[], config: Object }}
 */
function validateEnv(rawEnv = process.env, options = {}) {
  const { exitOnError = false, throwOnError = false } = options;
  const errors = [];

  const nodeEnv = (rawEnv.NODE_ENV || "development").toLowerCase();
  const isProduction = nodeEnv === "production";
  const isTest = nodeEnv === "test";

  // 1. Mandatory Core Variables
  const jwtSecret = rawEnv.JWT_SECRET || "";
  if (!jwtSecret && !isTest) {
    errors.push("JWT_SECRET is missing. An authoritative secret key is required.");
  } else if (isProduction) {
    if (KNOWN_PLACEHOLDER_SECRETS.includes(jwtSecret)) {
      errors.push("JWT_SECRET contains an insecure placeholder value not permitted in production.");
    }
    if (jwtSecret.length < 16) {
      errors.push("JWT_SECRET is too short for production (minimum 16 characters required).");
    }
  }

  const mongoUri = rawEnv.MONGO_URI || rawEnv.MONGODB_URI || "";
  if (!mongoUri && !isTest) {
    errors.push("MONGO_URI (or MONGODB_URI) is missing. Database connection string is required.");
  }

  // 2. Media & Cloud Storage Configuration
  const rawProvider = rawEnv.MEDIA_STORAGE_PROVIDER;
  const mediaProvider = (rawProvider || (isTest ? "memory" : "local")).toLowerCase();
  const validProviders = ["local", "memory", "r2", "s3", "vps-disk"];
  if (!validProviders.includes(mediaProvider)) {
    errors.push(
      `MEDIA_STORAGE_PROVIDER '${mediaProvider}' is invalid. Allowed providers: ${validProviders.join(", ")}`
    );
  }

  if (isProduction && mediaProvider === "memory") {
    errors.push("MEDIA_STORAGE_PROVIDER cannot be 'memory' in production environment.");
  }

  if (isProduction && mediaProvider === "local") {
    errors.push("MEDIA_STORAGE_PROVIDER cannot be 'local' in production environment. Production requires persistent VPS disk ('vps-disk') or cloud object storage ('r2').");
  }

  // Production must not accidentally default to local storage (Phase 10.13.1)
  if (isProduction && !rawProvider) {
    errors.push("MEDIA_STORAGE_PROVIDER must be explicitly configured in production (set to 'vps-disk' or 'r2'). Cannot default to local storage.");
  }

  // Conditional Cloudflare R2 Credentials (supporting R2_PUBLIC_URL alias)
  const r2 = {
    accountId: rawEnv.R2_ACCOUNT_ID || "",
    accessKeyId: rawEnv.R2_ACCESS_KEY_ID || "",
    secretAccessKey: rawEnv.R2_SECRET_ACCESS_KEY || "",
    bucketName: rawEnv.R2_BUCKET_NAME || "",
    publicBaseUrl: rawEnv.R2_PUBLIC_BASE_URL || rawEnv.R2_PUBLIC_URL || ""
  };

  if (mediaProvider === "r2") {
    if (!r2.bucketName) errors.push("R2_BUCKET_NAME is required when MEDIA_STORAGE_PROVIDER=r2.");
    if (!r2.accessKeyId) errors.push("R2_ACCESS_KEY_ID is required when MEDIA_STORAGE_PROVIDER=r2.");
    if (!r2.secretAccessKey) errors.push("R2_SECRET_ACCESS_KEY is required when MEDIA_STORAGE_PROVIDER=r2.");
    if (!r2.accountId) errors.push("R2_ACCOUNT_ID is required when MEDIA_STORAGE_PROVIDER=r2.");
    if (!r2.publicBaseUrl) errors.push("R2_PUBLIC_BASE_URL is required when MEDIA_STORAGE_PROVIDER=r2.");
  }

  // Persistent VPS Hostinger Disk Storage (Phase 10.18)
  const rawLocalMediaPath = rawEnv.LOCAL_MEDIA_PATH ? String(rawEnv.LOCAL_MEDIA_PATH).trim() : "";
  const rawLocalMediaPublicUrl = rawEnv.LOCAL_MEDIA_PUBLIC_URL ? String(rawEnv.LOCAL_MEDIA_PUBLIC_URL).trim() : "";

  if (mediaProvider === "vps-disk") {
    if (!rawLocalMediaPath) {
      if (isProduction) {
        errors.push("LOCAL_MEDIA_PATH is required in production when MEDIA_STORAGE_PROVIDER=vps-disk.");
      }
    } else if (!path.isAbsolute(rawLocalMediaPath)) {
      errors.push(`LOCAL_MEDIA_PATH '${rawLocalMediaPath}' must be a valid absolute filesystem path.`);
    }

    if (!rawLocalMediaPublicUrl) {
      if (isProduction) {
        errors.push("LOCAL_MEDIA_PUBLIC_URL is required in production when MEDIA_STORAGE_PROVIDER=vps-disk.");
      }
    } else {
      let isValidUrl = false;
      if (rawLocalMediaPublicUrl.startsWith("/")) {
        isValidUrl = !rawLocalMediaPublicUrl.includes("..") && !rawLocalMediaPublicUrl.includes("//");
      } else {
        try {
          const parsed = new URL(rawLocalMediaPublicUrl);
          isValidUrl = parsed.protocol === "http:" || parsed.protocol === "https:";
        } catch (e) {
          isValidUrl = false;
        }
      }
      if (!isValidUrl) {
        errors.push(`LOCAL_MEDIA_PUBLIC_URL '${rawLocalMediaPublicUrl}' is malformed or invalid.`);
      }
    }
  }

  const vpsDisk = {
    storagePath: rawLocalMediaPath
      ? path.resolve(rawLocalMediaPath)
      : (isTest ? "" : path.resolve(__dirname, "../../media-dev")),
    publicBaseUrl: rawLocalMediaPublicUrl ? rawLocalMediaPublicUrl.replace(/\/+$/, "") : "/media"
  };

  // 3. Port & Size Limits
  const port = parseInt(rawEnv.PORT, 10) || 5000;
  if (isNaN(port) || port <= 0 || port > 65535) {
    errors.push(`PORT '${rawEnv.PORT}' is not a valid TCP port number.`);
  }

  const maxFileSize = parseInt(rawEnv.MAX_MEDIA_FILE_SIZE_BYTES, 10) || 10485760; // 10MB default

  // 4. CORS Origins (supporting CLIENT_URL alias)
  let allowedOrigins = DEFAULT_ORIGINS;
  const rawOrigins = rawEnv.ALLOWED_ORIGINS || rawEnv.CLIENT_URL;
  if (rawOrigins) {
    allowedOrigins = rawOrigins.split(",")
      .map((o) => o.trim())
      .filter(Boolean);
  }

  if (isProduction) {
    if (allowedOrigins.length === 0) {
      errors.push("ALLOWED_ORIGINS must contain at least one trusted origin in production.");
    }
    if (allowedOrigins.includes("*")) {
      errors.push("ALLOWED_ORIGINS cannot contain wildcard '*' when credentials are enabled in production.");
    }
  }

  // 5. Public Site URL
  const siteUrl = rawEnv.SITE_URL || rawEnv.BASE_URL || (isProduction ? "https://www.8bloggen.com" : "http://localhost:5173");

  const config = {
    env: nodeEnv,
    isProduction,
    isTest,
    port,
    mongoUri,
    auth: {
      jwtSecret,
      adminSecretKey: rawEnv.ADMIN_SECRET_KEY || ""
    },
    cors: {
      allowedOrigins
    },
    media: {
      provider: mediaProvider,
      maxFileSize,
      r2,
      vpsDisk
    },
    ai: {
      groqApiKey: rawEnv.GROQ_API_KEY || ""
    },
    public: {
      siteUrl
    }
  };

  const isValid = errors.length === 0;

  if (!isValid) {
    const formattedError = formatStartupErrors(errors);
    if (exitOnError && !isTest) {
      console.error(formattedError);
      process.exit(1);
    }
    if (throwOnError) {
      const err = new Error("Configuration validation failed.");
      err.errors = errors;
      err.formattedMessage = formattedError;
      throw err;
    }
  }

  return { isValid, errors, config };
}

/**
 * Produces clean, readable output for configuration errors without leaking secrets.
 */
function formatStartupErrors(errors = []) {
  const lines = [
    "==================================================",
    "❌ 8bloggen Configuration Validation Failed",
    "=================================================="
  ];
  for (const err of errors) {
    lines.push(`- ${err}`);
  }
  lines.push("");
  lines.push("Please check your environment configuration:");
  lines.push("  Create or update: server/.env");
  lines.push("  Reference template: server/.env.example");
  lines.push("==================================================");
  return lines.join("\n");
}

/**
 * Returns a safe, masked startup summary string suitable for logging.
 */
function getSafeStartupSummary(config) {
  const maskedDb = config.mongoUri
    ? config.mongoUri.replace(/:([^:@]+)@/, ":****@")
    : "not configured";

  const lines = [
    "==================================================",
    "8bloggen Reference Platform — API Service",
    `Environment:     ${config.env}`,
    `Port:            ${config.port}`,
    `Database:        ${maskedDb.split("?")[0]}`,
    `Media Provider:  ${config.media.provider}`,
    `Allowed Origins: ${config.cors.allowedOrigins.length} configured`,
    `Public Site URL: ${config.public.siteUrl}`
  ];

  if (config.media.provider === "vps-disk" && config.media.vpsDisk) {
    lines.push(`Media Path:      ${config.media.vpsDisk.storagePath || "(default media-dev)"}`);
    lines.push(`Media Base URL:  ${config.media.vpsDisk.publicBaseUrl}`);
  }

  lines.push("==================================================");
  return lines.join("\n");
}

// Initial default validation run (non-fatal by default so tests can import safely)
const defaultResult = validateEnv(process.env, { exitOnError: false });

module.exports = {
  validateEnv,
  formatStartupErrors,
  getSafeStartupSummary,
  config: defaultResult.config,
  KNOWN_PLACEHOLDER_SECRETS,
  DEFAULT_ORIGINS
};
