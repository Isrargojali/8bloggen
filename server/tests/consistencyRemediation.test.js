// server/tests/consistencyRemediation.test.js

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";
process.env.ADMIN_SECRET_KEY = "test-admin-secret";

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const app = require("../index");
const { validateEnv } = require("../config/env");
const { INITIAL_PLANS } = require("../scripts/seedPlans");
const quotaService = require("../modules/quota/quota.service");
const ContactMessage = require("../models/ContactMessage");
const User = require("../models/User");
const Article = require("../models/Article");
const ArticleRevision = require("../models/ArticleRevision");

describe("Phase 10.14.1 — Final Production Consistency Remediation Suite", () => {
  const originalUserFindById = User.findById;
  const originalContactFindById = ContactMessage.findById;
  const originalContactSave = ContactMessage.prototype.save;

  afterEach(() => {
    User.findById = originalUserFindById;
    ContactMessage.findById = originalContactFindById;
    ContactMessage.prototype.save = originalContactSave;
  });

  const adminUser = {
    _id: "507f1f77bcf86cd799439001",
    name: "Platform Admin",
    email: "admin@8bloggen.com",
    role: "admin",
    isAdmin: true,
    isBlocked: false,
  };

  const adminToken = jwt.sign(
    { id: adminUser._id, email: adminUser.email, role: "admin", isAdmin: true },
    process.env.JWT_SECRET
  );

  // 1. Authoritative Plan Limits & Seed vs Fallback Parity
  it("enforces exact parity between seedPlans.js and quota.service.js fallback for Personal Free", async () => {
    const seedPersonal = INITIAL_PLANS.find((p) => p.slug === "personal-free");
    assert.ok(seedPersonal, "Personal Free must exist in seedPlans");

    const fallbackPersonal = await quotaService.getDefaultPlan("PERSONAL");
    assert.ok(fallbackPersonal, "Personal Free fallback must exist in quotaService");

    // Exact limits parity check
    assert.strictEqual(fallbackPersonal.limits.publishedArticles, seedPersonal.limits.publishedArticles);
    assert.strictEqual(fallbackPersonal.limits.publishedArticles, 1);

    assert.strictEqual(fallbackPersonal.limits.articlesPerMonth, seedPersonal.limits.articlesPerMonth);
    assert.strictEqual(fallbackPersonal.limits.articlesPerMonth, 1);

    assert.strictEqual(fallbackPersonal.limits.imagesPerArticle, seedPersonal.limits.imagesPerArticle);
    assert.strictEqual(fallbackPersonal.limits.imagesPerArticle, 3);

    assert.strictEqual(fallbackPersonal.limits.totalStorageBytes, seedPersonal.limits.totalStorageBytes);
    assert.strictEqual(fallbackPersonal.limits.totalStorageBytes, 104857600);

    assert.strictEqual(fallbackPersonal.limits.organizationSeats, seedPersonal.limits.organizationSeats);
    assert.strictEqual(fallbackPersonal.limits.organizationSeats, null);
  });

  it("enforces exact parity between seedPlans.js and quota.service.js fallback for Organization Pilot", async () => {
    const seedOrg = INITIAL_PLANS.find((p) => p.slug === "organization-pilot");
    assert.ok(seedOrg, "Organization Pilot must exist in seedPlans");

    const fallbackOrg = await quotaService.getDefaultPlan("ORGANIZATION");
    assert.ok(fallbackOrg, "Organization Pilot fallback must exist in quotaService");

    // Exact limits parity check
    assert.strictEqual(fallbackOrg.limits.publishedArticles, seedOrg.limits.publishedArticles);
    assert.strictEqual(fallbackOrg.limits.publishedArticles, 10);

    assert.strictEqual(fallbackOrg.limits.articlesPerMonth, seedOrg.limits.articlesPerMonth);
    assert.strictEqual(fallbackOrg.limits.articlesPerMonth, 10);

    assert.strictEqual(fallbackOrg.limits.imagesPerArticle, seedOrg.limits.imagesPerArticle);
    assert.strictEqual(fallbackOrg.limits.imagesPerArticle, 8);

    assert.strictEqual(fallbackOrg.limits.totalStorageBytes, seedOrg.limits.totalStorageBytes);
    assert.strictEqual(fallbackOrg.limits.totalStorageBytes, 1073741824);

    assert.strictEqual(fallbackOrg.limits.organizationSeats, seedOrg.limits.organizationSeats);
    assert.strictEqual(fallbackOrg.limits.organizationSeats, 5);
  });

  // 2. Production Storage Policy: Local Fallback Forbidden in Production
  it("strictly forbids MEDIA_STORAGE_PROVIDER='local' when NODE_ENV=production", () => {
    const prodEnv = {
      NODE_ENV: "production",
      PORT: "5000",
      MONGO_URI: "mongodb://localhost:27017/8bloggen",
      JWT_SECRET: "strong_production_secret_32_characters_long",
      ALLOWED_ORIGINS: "https://www.8bloggen.com",
      SITE_URL: "https://www.8bloggen.com",
      MEDIA_STORAGE_PROVIDER: "local"
    };

    const result = validateEnv(prodEnv);
    assert.strictEqual(result.isValid, false);
    assert.ok(
      result.errors.some((err) => err.includes("cannot be 'local' in production environment")),
      "Expected error rejecting local media storage in production"
    );
  });

  it("strictly forbids MEDIA_STORAGE_PROVIDER='memory' when NODE_ENV=production", () => {
    const prodEnv = {
      NODE_ENV: "production",
      PORT: "5000",
      MONGO_URI: "mongodb://localhost:27017/8bloggen",
      JWT_SECRET: "strong_production_secret_32_characters_long",
      ALLOWED_ORIGINS: "https://www.8bloggen.com",
      SITE_URL: "https://www.8bloggen.com",
      MEDIA_STORAGE_PROVIDER: "memory"
    };

    const result = validateEnv(prodEnv);
    assert.strictEqual(result.isValid, false);
    assert.ok(
      result.errors.some((err) => err.includes("cannot be 'memory' in production environment")),
      "Expected error rejecting memory media storage in production"
    );
  });

  // 3. Contact Submissions Data Minimization: No Cleartext IP/User-Agent Storage
  it("public contact form submission does NOT persist client IP address or user-agent in database", async () => {
    let capturedDoc = null;
    ContactMessage.prototype.save = async function () {
      capturedDoc = this;
      return this;
    };

    const res = await request(app)
      .post("/api/contact")
      .send({
        name: "Ali Raza",
        email: "ali@hunza.org",
        reason: "General enquiry",
        message: "Inquiring about historical references for Attabad lake formation in Gojal."
      });

    assert.strictEqual(res.status, 201);
    assert.ok(capturedDoc, "Document must have been saved");

    // Privacy assertion: zero cleartext network telemetry stored
    assert.strictEqual(capturedDoc.ipAddress, "", "ipAddress must be empty string");
    assert.strictEqual(capturedDoc.userAgent, "", "userAgent must be empty string");
  });

  // 4. Contact Status Canonicalization: Canonical Lowercase Persistence
  it("admin contact status update persists canonical lowercase status in database", async () => {
    User.findById = () => ({
      select: () => Promise.resolve({ ...adminUser })
    });

    const mockDoc = {
      _id: new mongoose.Types.ObjectId("507f1f77bcf86cd799439022"),
      name: "Ali Raza",
      email: "ali@hunza.org",
      reason: "General enquiry",
      status: "unread",
      save: async function () { return this; }
    };
    ContactMessage.findById = () => Promise.resolve(mockDoc);

    const res = await request(app)
      .patch(`/api/admin/contact/${mockDoc._id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "READ" });

    assert.strictEqual(res.status, 200);
    // API response presents uppercase for consistent UI display
    assert.strictEqual(res.body.data.status, "READ");
    // Database record stores canonical lowercase
    assert.strictEqual(mockDoc.status, "read");
  });

  // 5. Search Text Index Location Verification
  it("confirms full-text search index is placed on ArticleRevision (title, summary) and not Article", () => {
    const revisionIndexes = ArticleRevision.schema.indexes();
    const hasTextIndexOnRevision = revisionIndexes.some(([fields]) => {
      return fields.title === "text" && fields.summary === "text";
    });
    assert.strictEqual(hasTextIndexOnRevision, true, "ArticleRevision must have text index on title and summary");

    const articleIndexes = Article.schema.indexes();
    const hasTextIndexOnArticle = articleIndexes.some(([fields]) => {
      return fields.title === "text" || fields.summary === "text";
    });
    assert.strictEqual(hasTextIndexOnArticle, false, "Article must not have duplicate/mismatched text index");
  });
});

describe("Phase 10.14.2 — Canonical Domain & Production Naming Finalization Suite", () => {
  const { CANONICAL_HOST } = require("../config/site");
  const { buildCanonicalUrl, buildArticleSeo } = require("../utils/seoMeta");

  it("verifies canonical host defaults to https://www.8bloggen.com", () => {
    assert.strictEqual(CANONICAL_HOST, "https://www.8bloggen.com");
  });

  it("verifies buildCanonicalUrl generates normalized canonical URLs with https://www.8bloggen.com", () => {
    assert.strictEqual(buildCanonicalUrl("/"), "https://www.8bloggen.com/");
    assert.strictEqual(buildCanonicalUrl("/about"), "https://www.8bloggen.com/about");
    assert.strictEqual(buildCanonicalUrl("/contact"), "https://www.8bloggen.com/contact");
    assert.strictEqual(buildCanonicalUrl("articles/history-gilgit"), "https://www.8bloggen.com/articles/history-gilgit");
    assert.strictEqual(buildCanonicalUrl("/category/geography-places"), "https://www.8bloggen.com/category/geography-places");
  });

  it("verifies root /sitemap.xml and /robots.txt emit canonical www host", async () => {
    const sitemapRes = await request(app).get("/sitemap.xml");
    assert.strictEqual(sitemapRes.status, 200);
    assert.ok(sitemapRes.text.includes("<loc>https://www.8bloggen.com/</loc>"));

    const robotsRes = await request(app).get("/robots.txt");
    assert.strictEqual(robotsRes.status, 200);
    assert.ok(robotsRes.text.includes("Sitemap: https://www.8bloggen.com/sitemap.xml"));
  });

  it("verifies OpenGraph and JSON-LD metadata use canonical www host", () => {
    const mockArticle = {
      slug: "karakoram-highway-history",
      publishedRevisionId: {
        title: "Karakoram Highway History",
        summary: "The construction and historical significance of the Karakoram Highway in Gilgit-Baltistan."
      }
    };
    const seo = buildArticleSeo(mockArticle);
    assert.strictEqual(seo.canonicalUrl, "https://www.8bloggen.com/articles/karakoram-highway-history");
    const { renderMetaTags } = require("../utils/seoMeta");
    const metaHtml = renderMetaTags(seo);
    assert.ok(metaHtml.includes('<meta property="og:url" content="https://www.8bloggen.com/articles/karakoram-highway-history">'));
    assert.ok(seo.jsonLd["@graph"]);
    const articleNode = seo.jsonLd["@graph"].find((n) => n["@type"] === "Article");
    assert.ok(articleNode);
    assert.strictEqual(articleNode.mainEntityOfPage["@id"], "https://www.8bloggen.com/articles/karakoram-highway-history");
  });

  it("verifies production CORS configuration parses both www and apex origins", () => {
    const prodEnv = {
      NODE_ENV: "production",
      PORT: "5000",
      MONGO_URI: "mongodb://localhost:27017/8bloggen",
      JWT_SECRET: "strong_production_secret_32_characters_long",
      ALLOWED_ORIGINS: "https://www.8bloggen.com,https://8bloggen.com",
      SITE_URL: "https://www.8bloggen.com",
      MEDIA_STORAGE_PROVIDER: "r2",
      R2_ACCOUNT_ID: "test-account",
      R2_ACCESS_KEY_ID: "test-key",
      R2_SECRET_ACCESS_KEY: "test-secret",
      R2_BUCKET_NAME: "8bloggen-media-prod",
      R2_PUBLIC_BASE_URL: "https://media.8bloggen.com"
    };

    const result = validateEnv(prodEnv);
    assert.strictEqual(result.isValid, true);
    assert.strictEqual(result.config.cors.allowedOrigins.includes("https://www.8bloggen.com"), true);
    assert.strictEqual(result.config.cors.allowedOrigins.includes("https://8bloggen.com"), true);
    assert.strictEqual(result.config.public.siteUrl, "https://www.8bloggen.com");
  });

  it("verifies R2 media public CDN host is media.8bloggen.com independent of site host", () => {
    const prodEnv = {
      NODE_ENV: "production",
      PORT: "5000",
      MONGO_URI: "mongodb://localhost:27017/8bloggen",
      JWT_SECRET: "strong_production_secret_32_characters_long",
      ALLOWED_ORIGINS: "https://www.8bloggen.com",
      SITE_URL: "https://www.8bloggen.com",
      MEDIA_STORAGE_PROVIDER: "r2",
      R2_ACCOUNT_ID: "test-account",
      R2_ACCESS_KEY_ID: "test-key",
      R2_SECRET_ACCESS_KEY: "test-secret",
      R2_BUCKET_NAME: "8bloggen-media-prod",
      R2_PUBLIC_BASE_URL: "https://media.8bloggen.com"
    };

    const result = validateEnv(prodEnv);
    assert.strictEqual(result.isValid, true);
    assert.strictEqual(result.config.media.r2.publicBaseUrl, "https://media.8bloggen.com");
    assert.notStrictEqual(result.config.media.r2.publicBaseUrl, result.config.public.siteUrl);
    assert.strictEqual(result.config.media.r2.bucketName, "8bloggen-media-prod");
  });

  it("verifies production plan slug is consistently organization-pilot", () => {
    const seedOrg = INITIAL_PLANS.find((p) => p.name === "Organization Pilot");
    assert.ok(seedOrg);
    assert.strictEqual(seedOrg.slug, "organization-pilot");
  });
});

