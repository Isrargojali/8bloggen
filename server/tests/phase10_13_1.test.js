// server/tests/phase10_13_1.test.js

process.env.NODE_ENV = "test";

const { test } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const app = require("../index");
const User = require("../models/User");
const { validateEnv } = require("../config/env");
const verificationJobService = require("../modules/verification/verificationJob.service");

test("Phase 10.13.1 — Production Configuration Blocker Remediation & Consistency", async (t) => {

  // ---------------------------------------------------------------------------
  // 1. Environment Variable Validation & Storage Fallback Safety
  // ---------------------------------------------------------------------------
  await t.test("1. Production Local Media Rejection & R2 Requirements", () => {
    // A: In production, missing MEDIA_STORAGE_PROVIDER must fail
    const resNoMedia = validateEnv({
      NODE_ENV: "production",
      MONGO_URI: "mongodb://localhost:27017/test",
      JWT_SECRET: "test-secret-at-least-32-chars-long!",
      SITE_URL: "https://www.8bloggen.com"
    });
    assert.strictEqual(resNoMedia.isValid, false);
    assert.ok(resNoMedia.errors.some(e => e.includes("MEDIA_STORAGE_PROVIDER")));

    // B: In production with r2, missing R2 credentials must fail
    const resNoR2Creds = validateEnv({
      NODE_ENV: "production",
      MONGO_URI: "mongodb://localhost:27017/test",
      JWT_SECRET: "test-secret-at-least-32-chars-long!",
      SITE_URL: "https://www.8bloggen.com",
      MEDIA_STORAGE_PROVIDER: "r2"
    });
    assert.strictEqual(resNoR2Creds.isValid, false);
    assert.ok(resNoR2Creds.errors.some(e => e.includes("R2_ACCOUNT_ID")));

    // C: In development, MEDIA_STORAGE_PROVIDER can default to local
    const devRes = validateEnv({
      NODE_ENV: "development",
      MONGO_URI: "mongodb://localhost:27017/test",
      JWT_SECRET: "test-secret-at-least-32-chars-long!",
      SITE_URL: "http://localhost:5000"
    });
    assert.strictEqual(devRes.isValid, true);
    assert.strictEqual(devRes.config.media.provider, "local");
  });

  // ---------------------------------------------------------------------------
  // 2. Environment Variable Aliases
  // ---------------------------------------------------------------------------
  await t.test("2. Backwards-Compatible Environment Aliases", () => {
    // A: R2_PUBLIC_URL fallback for R2_PUBLIC_BASE_URL
    const r2Res = validateEnv({
      NODE_ENV: "production",
      MONGO_URI: "mongodb://localhost:27017/test",
      JWT_SECRET: "test-secret-at-least-32-chars-long!",
      SITE_URL: "https://www.8bloggen.com",
      MEDIA_STORAGE_PROVIDER: "r2",
      R2_ACCOUNT_ID: "mock-account-id",
      R2_ACCESS_KEY_ID: "mock-access-key",
      R2_SECRET_ACCESS_KEY: "mock-secret-key",
      R2_BUCKET_NAME: "mock-bucket",
      R2_PUBLIC_URL: "https://media.8bloggen.com"
    });
    assert.strictEqual(r2Res.isValid, true);
    assert.strictEqual(r2Res.config.media.r2.publicBaseUrl, "https://media.8bloggen.com");

    // B: CLIENT_URL fallback for ALLOWED_ORIGINS
    const corsRes = validateEnv({
      NODE_ENV: "development",
      MONGO_URI: "mongodb://localhost:27017/test",
      JWT_SECRET: "test-secret-at-least-32-chars-long!",
      SITE_URL: "https://www.8bloggen.com",
      CLIENT_URL: "https://preview.8bloggen.com"
    });
    assert.strictEqual(corsRes.isValid, true);
    assert.ok(corsRes.config.cors.allowedOrigins.includes("https://preview.8bloggen.com"));

    // C: MONGODB_URI fallback for MONGO_URI
    const mongoRes = validateEnv({
      NODE_ENV: "development",
      MONGODB_URI: "mongodb://localhost:27017/fallback-db",
      JWT_SECRET: "test-secret-at-least-32-chars-long!",
      SITE_URL: "https://www.8bloggen.com"
    });
    assert.strictEqual(mongoRes.isValid, true);
    assert.strictEqual(mongoRes.config.mongoUri, "mongodb://localhost:27017/fallback-db");
  });

  // ---------------------------------------------------------------------------
  // 3. Optional Groq Behavior
  // ---------------------------------------------------------------------------
  await t.test("3. Groq API Key is strictly optional for core startup", () => {
    const configWithoutGroq = validateEnv({
      NODE_ENV: "development",
      MONGO_URI: "mongodb://localhost:27017/test",
      JWT_SECRET: "test-secret-at-least-32-chars-long!",
      SITE_URL: "https://www.8bloggen.com"
    });
    assert.strictEqual(configWithoutGroq.isValid, true);
    assert.strictEqual(configWithoutGroq.config.ai.groqApiKey, "");
  });

  // ---------------------------------------------------------------------------
  // 4. Trust Proxy & Client IP Behind Single Proxy
  // ---------------------------------------------------------------------------
  await t.test("4. Trust Proxy distinguishes client IPs behind single reverse proxy", async () => {
    assert.strictEqual(app.get("trust proxy"), 1);

    const res = await request(app)
      .get("/api/health")
      .set("X-Forwarded-For", "203.0.113.195, 10.0.0.1");
    assert.strictEqual(res.status, 200);
  });

  // ---------------------------------------------------------------------------
  // 5. Admin Password Reset Hardening & Session Invalidation
  // ---------------------------------------------------------------------------
  await t.test("5. Admin Password Reset enforces 8 chars and invalidates active JWTs", async () => {
    const adminUser = {
      _id: new mongoose.Types.ObjectId(),
      name: "Super Admin",
      email: "admin@8bloggen.com",
      role: "admin",
      isAdmin: true,
      tokenVersion: 1
    };

    const targetUser = {
      _id: new mongoose.Types.ObjectId(),
      name: "Target Writer",
      email: "writer@8bloggen.com",
      role: "writer",
      isAdmin: false,
      tokenVersion: 1,
      save: async function() { return this; }
    };

    const jwtSecret = process.env.JWT_SECRET || "phase10-super-secure-jwt-test-secret-32-chars";

    const adminToken = jwt.sign(
      { id: adminUser._id.toString(), role: "admin", tokenVersion: 1 },
      jwtSecret,
      { expiresIn: "1h" }
    );

    const oldTargetToken = jwt.sign(
      { id: targetUser._id.toString(), role: "writer", tokenVersion: 1 },
      jwtSecret,
      { expiresIn: "1h" }
    );

    const origFindById = User.findById;
    User.findById = function(id) {
      const idStr = id ? id.toString() : "";
      let found = null;
      if (idStr === adminUser._id.toString()) found = adminUser;
      if (idStr === targetUser._id.toString()) found = targetUser;

      return {
        select: function() { return Promise.resolve(found); },
        then: function(resolve, reject) { return Promise.resolve(found).then(resolve, reject); }
      };
    };

    try {
      // A: Password under 8 chars must be rejected
      const shortPassRes = await request(app)
        .put(`/api/auth/admin/users/${targetUser._id}/reset-password`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ newPassword: "short" });
      assert.strictEqual(shortPassRes.status, 400);
      assert.ok(shortPassRes.body.error.includes("8 characters"));

      // B: Reset with 8+ chars must increment tokenVersion
      const validResetRes = await request(app)
        .put(`/api/auth/admin/users/${targetUser._id}/reset-password`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ newPassword: "newSecurePassword123!" });
      assert.strictEqual(validResetRes.status, 200);
      assert.strictEqual(targetUser.tokenVersion, 2);

      // C: Old token with tokenVersion: 1 must now be rejected
      const checkRes = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${oldTargetToken}`);
      assert.strictEqual(checkRes.status, 401);
      assert.ok(checkRes.body.error.includes("revoked") || checkRes.body.error.includes("log in again"));
    } finally {
      User.findById = origFindById;
    }
  });

  // ---------------------------------------------------------------------------
  // 6. Verification Job Startup Recovery Idempotency
  // ---------------------------------------------------------------------------
  await t.test("6. Verification Job Recovery runs safely and idempotently", async () => {
    const recoveryResult = await verificationJobService.recoverStalledSubmissions();
    assert.ok(recoveryResult);
    assert.strictEqual(typeof recoveryResult.recovered, "number");
  });

  // ---------------------------------------------------------------------------
  // 7. Dynamic Sitemap & Robots Routing
  // ---------------------------------------------------------------------------
  await t.test("7. Root /sitemap.xml and /robots.txt return 200 OK without redirect", async () => {
    const sitemapRes = await request(app).get("/sitemap.xml");
    assert.strictEqual(sitemapRes.status, 200);
    assert.strictEqual(sitemapRes.headers["content-type"].includes("xml"), true);
    assert.ok(sitemapRes.text.includes("<urlset"));

    const robotsRes = await request(app).get("/robots.txt");
    assert.strictEqual(robotsRes.status, 200);
    assert.ok(robotsRes.text.includes("User-agent: *"));
    assert.ok(robotsRes.text.includes("Sitemap:"));
  });

  // ---------------------------------------------------------------------------
  // 8. Express Catch-All Document Routes Serving
  // ---------------------------------------------------------------------------
  await t.test("8. Express serves HTML documents for standard client routes", async () => {
    const routesToTest = [
      "/",
      "/about",
      "/contact",
      "/login",
      "/signup",
      "/blogs"
    ];

    for (const route of routesToTest) {
      const res = await request(app).get(route);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers["content-type"].includes("html"), true);
      assert.ok(res.text.includes('<div id="root"></div>'));
    }
  });

});
