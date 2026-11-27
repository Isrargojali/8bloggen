// server/tests/phase10.test.js

/**
 * Phase 10 — Production Readiness, Migration Safety & Launch Hardening Test Suite
 * 
 * Tests:
 * 1. Centralized Environment Configuration & Validation
 * 2. Health & Readiness Endpoints
 * 3. Security Headers & Request ID Tracing
 * 4. CORS Policy & Origin Protection
 * 5. Input Limits & Search Query Hardening
 * 6. Database Compound Indexes
 * 7. Legacy Migration Assessment Tool Zero-Write Safety
 */

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";
process.env.MEDIA_STORAGE_PROVIDER = "memory";

const test = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const app = require("../index");
const { validateEnv, getSafeStartupSummary } = require("../config/env");
const Article = require("../models/Article");
const { assessBlogs } = require("../../scripts/assessLegacyMigration");

test("Phase 10 — Production Readiness & Launch Hardening Tests", async (t) => {

  // ---------------------------------------------------------------------------
  // 1. Centralized Environment Configuration & Validation
  // ---------------------------------------------------------------------------
  await t.test("1. Centralized Environment Configuration & Validation", async (t1) => {

    await t1.test("missing JWT_SECRET fails validation with clear error in non-test mode", () => {
      const result = validateEnv({
        NODE_ENV: "development",
        MONGO_URI: "mongodb://localhost:27017/test"
      });
      assert.strictEqual(result.isValid, false);
      assert.ok(result.errors.some((e) => e.includes("JWT_SECRET is missing")));
    });

    await t1.test("missing MONGO_URI fails validation in non-test mode", () => {
      const result = validateEnv({
        NODE_ENV: "development",
        JWT_SECRET: "a-very-long-and-secure-secret-key"
      });
      assert.strictEqual(result.isValid, false);
      assert.ok(result.errors.some((e) => e.includes("MONGO_URI")));
    });

    await t1.test("local media mode does NOT require Cloudflare R2 credentials", () => {
      const result = validateEnv({
        NODE_ENV: "development",
        JWT_SECRET: "a-very-long-and-secure-secret-key",
        MONGO_URI: "mongodb://localhost:27017/test",
        MEDIA_STORAGE_PROVIDER: "local"
      });
      assert.strictEqual(result.isValid, true);
      assert.strictEqual(result.config.media.provider, "local");
    });

    await t1.test("r2 media mode requires complete R2 credentials", () => {
      const result = validateEnv({
        NODE_ENV: "development",
        JWT_SECRET: "a-very-long-and-secure-secret-key",
        MONGO_URI: "mongodb://localhost:27017/test",
        MEDIA_STORAGE_PROVIDER: "r2"
      });
      assert.strictEqual(result.isValid, false);
      assert.ok(result.errors.some((e) => e.includes("R2_BUCKET_NAME")));
      assert.ok(result.errors.some((e) => e.includes("R2_ACCESS_KEY_ID")));
      assert.ok(result.errors.some((e) => e.includes("R2_SECRET_ACCESS_KEY")));
      assert.ok(result.errors.some((e) => e.includes("R2_ACCOUNT_ID")));
      assert.ok(result.errors.some((e) => e.includes("R2_PUBLIC_BASE_URL")));
    });

    await t1.test("placeholder JWT secret is strictly rejected in production", () => {
      const result = validateEnv({
        NODE_ENV: "production",
        JWT_SECRET: "your_strong_jwt_secret_here",
        MONGO_URI: "mongodb://localhost:27017/prod",
        ALLOWED_ORIGINS: "https://www.8bloggen.com"
      });
      assert.strictEqual(result.isValid, false);
      assert.ok(result.errors.some((e) => e.includes("placeholder value not permitted in production")));
    });

    await t1.test("short JWT secret (<16 chars) is rejected in production", () => {
      const result = validateEnv({
        NODE_ENV: "production",
        JWT_SECRET: "short-sec",
        MONGO_URI: "mongodb://localhost:27017/prod",
        ALLOWED_ORIGINS: "https://www.8bloggen.com"
      });
      assert.strictEqual(result.isValid, false);
      assert.ok(result.errors.some((e) => e.includes("minimum 16 characters required")));
    });

    await t1.test("wildcard CORS origin is rejected in production", () => {
      const result = validateEnv({
        NODE_ENV: "production",
        JWT_SECRET: "a-super-strong-production-secret-key-12345",
        MONGO_URI: "mongodb://localhost:27017/prod",
        ALLOWED_ORIGINS: "*"
      });
      assert.strictEqual(result.isValid, false);
      assert.ok(result.errors.some((e) => e.includes("cannot contain wildcard '*'")));
    });

    await t1.test("safe startup summary masks credentials and never leaks secrets", () => {
      const sampleConfig = {
        env: "production",
        port: 5000,
        mongoUri: "mongodb://prod_user:SuperSecretPassword123@mongo.internal:27017/8bloggen",
        auth: { jwtSecret: "SuperSecretJwtKey987654321" },
        cors: { allowedOrigins: ["https://www.8bloggen.com"] },
        media: { provider: "r2" },
        public: { siteUrl: "https://www.8bloggen.com" }
      };

      const summary = getSafeStartupSummary(sampleConfig);
      assert.ok(!summary.includes("SuperSecretPassword123"));
      assert.ok(!summary.includes("SuperSecretJwtKey987654321"));
      assert.ok(summary.includes("mongodb://prod_user:****@mongo.internal:27017/8bloggen"));
      assert.ok(summary.includes("Media Provider:  r2"));
    });
  });

  // ---------------------------------------------------------------------------
  // 2. Health & Readiness Endpoints
  // ---------------------------------------------------------------------------
  await t.test("2. Health & Readiness Endpoints", async (t2) => {

    await t2.test("GET /api/health returns 200 with service metadata and zero secrets", async () => {
      const res = await request(app).get("/api/health");
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.status, "ok");
      assert.strictEqual(res.body.service, "8bloggen-api");
      assert.ok(res.body.timestamp);
      assert.strictEqual(typeof res.body.environment, "string");
      assert.strictEqual(res.body.jwtSecret, undefined);
      assert.strictEqual(res.body.mongoUri, undefined);
    });

    await t2.test("GET /api/ready reports dependency state", async () => {
      const res = await request(app).get("/api/ready");
      // Status will be 200 (if memory db connected) or 503 (if disconnected), both handled safely
      assert.ok([200, 503].includes(res.status));
      assert.ok(res.body.dependencies);
      assert.ok(typeof res.body.dependencies.mediaProvider === "string");
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Security Headers & Request ID Tracing
  // ---------------------------------------------------------------------------
  await t.test("3. Security Headers & Request ID Tracing", async (t3) => {

    await t3.test("responses include modern OWASP security headers", async () => {
      const res = await request(app).get("/api/health");
      assert.strictEqual(res.headers["x-content-type-options"], "nosniff");
      assert.strictEqual(res.headers["x-frame-options"], "SAMEORIGIN");
      assert.strictEqual(res.headers["referrer-policy"], "strict-origin-when-cross-origin");
      assert.strictEqual(res.headers["x-xss-protection"], "0");
      assert.ok(res.headers["content-security-policy"]);
      assert.ok(res.headers["permissions-policy"]);
    });

    await t3.test("attaches unique X-Request-ID and propagates incoming X-Request-ID", async () => {
      const res1 = await request(app).get("/api/health");
      assert.ok(res1.headers["x-request-id"]);

      const customId = "trace-custom-uuid-12345";
      const res2 = await request(app).get("/api/health").set("X-Request-ID", customId);
      assert.strictEqual(res2.headers["x-request-id"], customId);
    });
  });

  // ---------------------------------------------------------------------------
  // 4. CORS Policy & Origin Protection
  // ---------------------------------------------------------------------------
  await t.test("4. CORS Policy & Origin Protection", async (t4) => {

    await t4.test("configured origin is allowed with matching header", async () => {
      const res = await request(app)
        .get("/api/health")
        .set("Origin", "https://www.8bloggen.com");
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers["access-control-allow-origin"], "https://www.8bloggen.com");
    });

    await t4.test("untrusted origin is rejected with 403 CORS error", async () => {
      const res = await request(app)
        .get("/api/health")
        .set("Origin", "https://malicious-phishing-site.example");
      assert.strictEqual(res.status, 403);
      assert.ok(res.body.error.includes("CORS policy violation"));
      assert.ok(res.body.requestId);
    });
  });

  // ---------------------------------------------------------------------------
  // 5. Input Limits & Search Query Hardening
  // ---------------------------------------------------------------------------
  await t.test("5. Input Limits & Search Query Hardening", async (t5) => {

    await t5.test("rejects request bodies exceeding 2MB limit with 413", async () => {
      const hugePayload = "A".repeat(2.5 * 1024 * 1024); // 2.5MB string
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "test@example.com", padding: hugePayload });
      assert.strictEqual(res.status, 413);
    });

    await t5.test("public search safely handles complex regex characters without crashing", async () => {
      const specialQuery = ".*+?^${}()|[\\]\\";
      const res = await request(app)
        .get(`/api/public/search?q=${encodeURIComponent(specialQuery)}`);
      assert.strictEqual(res.status, 200);
      assert.ok(Array.isArray(res.body.results));
    });

    await t5.test("public search clamps excessive query length", async () => {
      const longQuery = "gilgit".repeat(30); // 180 chars
      const res = await request(app)
        .get(`/api/public/search?q=${encodeURIComponent(longQuery)}`);
      assert.strictEqual(res.status, 200);
      assert.ok(res.body.query.length <= 100);
    });
  });

  // ---------------------------------------------------------------------------
  // 6. Database Compound Indexes
  // ---------------------------------------------------------------------------
  await t.test("6. Database Compound Indexes", async (t6) => {

    await t6.test("Article schema declares compound indexes for public performance", () => {
      const indexes = Article.schema.indexes();
      
      const hasPublishedAtCompound = indexes.some(
        ([idx]) => idx.status === 1 && idx.publishedAt === -1
      );
      assert.ok(hasPublishedAtCompound, "Article missing { status: 1, publishedAt: -1 } index");

      const hasCategoryCompound = indexes.some(
        ([idx]) => idx.categoryId === 1 && idx.status === 1 && idx.publishedAt === -1
      );
      assert.ok(hasCategoryCompound, "Article missing { categoryId: 1, status: 1, publishedAt: -1 } index");

      const hasUpdatedCompound = indexes.some(
        ([idx]) => idx.status === 1 && idx.lastPublicUpdateAt === -1
      );
      assert.ok(hasUpdatedCompound, "Article missing { status: 1, lastPublicUpdateAt: -1 } index");
    });
  });

  // ---------------------------------------------------------------------------
  // 7. Legacy Migration Assessment Tool Zero-Write Safety
  // ---------------------------------------------------------------------------
  await t.test("7. Legacy Migration Assessment Tool Zero-Write Safety", async (t7) => {

    await t7.test("assessBlogs calculates accurate readiness manifest without mutating input", () => {
      const mockCategories = [
        { _id: "cat1", slug: "history-timeline", key: "history", name: "History & Timeline" },
        { _id: "cat2", slug: "places", key: "places", name: "Places" }
      ];

      const mockBlogs = [
        {
          _id: "blog1",
          title: "Ancient History of Gilgit",
          category: "history-timeline",
          image: "heritage.jpg",
          sources: [
            { title: "Gazetteer 1904", url: "https://example.com/gazetteer" },
            { title: "Academic paper", url: "https://example.com/paper" }
          ]
        },
        {
          _id: "blog2",
          title: "My Trip to Hunza",
          category: "unknown-travel",
          image: "hunza.jpg",
          sources: []
        },
        {
          _id: "blog3",
          title: "Ancient History of Gilgit", // Slug collision test
          category: "history-timeline",
          image: null,
          sources: []
        }
      ];

      const existingSlugs = new Set(["existing-article-slug"]);
      const { summary, manifest } = assessBlogs(mockBlogs, mockCategories, existingSlugs);

      assert.strictEqual(summary.totalBlogs, 3);
      assert.strictEqual(summary.ready, 1); // Only blog1 has valid category and >=2 sources
      assert.strictEqual(summary.categoryRequired, 1); // blog2 has unknown category
      assert.strictEqual(summary.sourceReviewRequired, 2); // blog2 and blog3 lack sources
      assert.strictEqual(summary.missingMedia, 1); // blog3 has no image
      assert.strictEqual(summary.slugCollisions, 1); // blog3 collides with blog1

      assert.strictEqual(manifest[0].readiness, "READY");
      assert.strictEqual(manifest[1].readiness, "CATEGORY_REQUIRED");
      assert.strictEqual(manifest[2].readiness, "MANUAL_REVIEW_REQUIRED");
      assert.strictEqual(manifest[2].proposedSlug, "ancient-history-of-gilgit-1");

      // Verify input blogs were not mutated
      assert.strictEqual(mockBlogs.length, 3);
      assert.strictEqual(mockBlogs[0].title, "Ancient History of Gilgit");
    });
  });

  // ---------------------------------------------------------------------------
  // 8. SSRF & Private IP Address Filtering
  // ---------------------------------------------------------------------------
  await t.test("8. SSRF & Private IP Address Filtering", async (t8) => {
    const { isPrivateIPv4, isPrivateIPv6, validateUrlSafety } = require("../services/urlSafetyService");
    const { validateDestinationUrl } = require("../modules/advertising/advertising.validator");

    await t8.test("blocks loopback 127.0.0.0/8 and 0.0.0.0/8", () => {
      assert.strictEqual(isPrivateIPv4("127.0.0.1"), true);
      assert.strictEqual(isPrivateIPv4("127.255.255.254"), true);
      assert.strictEqual(isPrivateIPv4("0.0.0.0"), true);
    });

    await t8.test("blocks RFC1918 private subnets (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16)", () => {
      assert.strictEqual(isPrivateIPv4("10.0.0.1"), true);
      assert.strictEqual(isPrivateIPv4("10.255.0.1"), true);
      assert.strictEqual(isPrivateIPv4("172.16.0.1"), true);
      assert.strictEqual(isPrivateIPv4("172.31.255.254"), true);
      assert.strictEqual(isPrivateIPv4("192.168.1.1"), true);
      assert.strictEqual(isPrivateIPv4("192.168.254.254"), true);
    });

    await t8.test("blocks cloud metadata address 169.254.169.254", () => {
      assert.strictEqual(isPrivateIPv4("169.254.169.254"), true);
    });

    await t8.test("blocks IPv6 loopback and private ranges", () => {
      assert.strictEqual(isPrivateIPv6("::1"), true);
      assert.strictEqual(isPrivateIPv6("fe80::1"), true);
      assert.strictEqual(isPrivateIPv6("fc00::1"), true);
    });

    await t8.test("allows legitimate public routable IPv4", () => {
      assert.strictEqual(isPrivateIPv4("8.8.8.8"), false);
      assert.strictEqual(isPrivateIPv4("93.184.216.34"), false);
    });

    await t8.test("validateUrlSafety rejects localhost, disallowed protocols and cloud metadata", async () => {
      const resLocal = await validateUrlSafety("http://localhost:5000/api/admin");
      assert.strictEqual(resLocal.isSafe, false);

      const resProto = await validateUrlSafety("ftp://example.com/file");
      assert.strictEqual(resProto.isSafe, false);

      const resMeta = await validateUrlSafety("http://169.254.169.254/latest/meta-data");
      assert.strictEqual(resMeta.isSafe, false);
    });

    await t8.test("destination URL validator rejects javascript: and localhost addresses", () => {
      assert.throws(() => validateDestinationUrl("javascript:alert(1)"), /protocol/);
      assert.throws(() => validateDestinationUrl("http://localhost:3000"), /private/);
      assert.throws(() => validateDestinationUrl("http://192.168.1.1/router"), /private/);
      const valid = validateDestinationUrl("https://unesco.org/heritage");
      assert.strictEqual(valid, "https://unesco.org/heritage");
    });
  });

  // ---------------------------------------------------------------------------
  // 9. SEO & Crawler Boundary Controls
  // ---------------------------------------------------------------------------
  await t.test("9. SEO & Crawler Boundary Controls", async (t9) => {
    await t9.test("robots.txt allows public routes and strictly disallows internal/workspace/admin/api", async () => {
      const res = await request(app).get("/api/public/robots.txt");
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers["content-type"].includes("text/plain"), true);
      assert.ok(res.text.includes("Allow: /"));
      assert.ok(res.text.includes("Allow: /articles/"));
      assert.ok(res.text.includes("Allow: /category/"));
      assert.ok(res.text.includes("Allow: /organizations/"));
      assert.ok(res.text.includes("Allow: /contributors/"));
      assert.ok(res.text.includes("Disallow: /workspace/"));
      assert.ok(res.text.includes("Disallow: /internal/"));
      assert.ok(res.text.includes("Disallow: /admin/"));
      assert.ok(res.text.includes("Disallow: /api/"));
    });

    await t9.test("sitemap.xml escapes XML and includes valid urlset structure", async () => {
      const res = await request(app).get("/api/public/sitemap.xml");
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers["content-type"].includes("xml"), true);
      assert.ok(res.text.includes("<urlset"));
      assert.ok(res.text.includes("</urlset>"));
      assert.ok(res.text.includes("https://www.8bloggen.com/"));
      assert.ok(!res.text.includes("/workspace/"));
      assert.ok(!res.text.includes("/internal/"));
      assert.ok(!res.text.includes("/admin/"));
    });
  });

  // ---------------------------------------------------------------------------
  // 10. Privacy & Public Data Exposure Audits
  // ---------------------------------------------------------------------------
  await t.test("10. Privacy & Public Data Exposure Audits", async (t10) => {
    await t10.test("public health endpoint does not leak secrets, DB URI, or filesystem paths", async () => {
      const res = await request(app).get("/api/health");
      assert.strictEqual(res.status, 200);
      assert.ok(res.body.status === "healthy" || res.body.status === "ok");
      assert.strictEqual(res.body.jwtSecret, undefined);
      assert.strictEqual(res.body.mongoUri, undefined);
      assert.strictEqual(res.body.env, undefined);
    });

    await t10.test("public ads endpoint never returns advertiser email, rates, or internal notes", async () => {
      const res = await request(app).get("/api/public/ads?placement=HOME_AFTER_HERO");
      assert.strictEqual(res.status, 200);
      if (res.body.ad) {
        assert.strictEqual(res.body.ad.contactEmail, undefined);
        assert.strictEqual(res.body.ad.contractRates, undefined);
        assert.strictEqual(res.body.ad.internalNotes, undefined);
      }
    });
  });

  // ---------------------------------------------------------------------------
  // 11. Reverse Proxy & Network Configuration Audits
  // ---------------------------------------------------------------------------
  await t.test("11. Reverse Proxy & Network Configuration Audits", async (t11) => {
    await t11.test("app enables trust proxy (1 hop) for accurate client IP resolution behind Nginx", () => {
      assert.strictEqual(app.get("trust proxy"), 1);
    });
  });

});

