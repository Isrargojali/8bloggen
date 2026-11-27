// server/tests/securityRemediation.test.js

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";
process.env.ADMIN_SECRET_KEY = "test-admin-secret";

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const app = require("../index");

const User = require("../models/User");
const Blog = require("../models/Blog");
const Category = require("../models/Category");
const Article = require("../models/Article");
const ArticleRevision = require("../models/ArticleRevision");
const AdCreative = require("../models/AdCreative");
const AdImpression = require("../models/AdImpression");

const { sanitizeHtml, sanitizeArticleHTML } = require("../utils/htmlSanitizer");
const { validateUrlSafety, probeWebSource } = require("../services/urlSafetyService");

describe("Critical Security Remediation Suite", () => {
  // -------------------------------------------------------------------------
  // 1. STORED & REFLECTED XSS DEFENSE-IN-DEPTH TESTS
  // -------------------------------------------------------------------------
  describe("1. Server HTML Sanitizer & XSS Defense Tests", () => {
    it("strips standard script tags and inner code", () => {
      const dirty = '<p>Gilgit History</p><script>alert("XSS")</script><p>Reference text</p>';
      const clean = sanitizeHtml(dirty);
      assert.strictEqual(clean.includes("<script>"), false);
      assert.strictEqual(clean.includes("alert("), false);
      assert.strictEqual(clean.includes("Gilgit History"), true);
      assert.strictEqual(clean.includes("Reference text"), true);
    });

    it("strips img event handlers and malformed svg/onload payloads", () => {
      const dirty = '<img src="valid.jpg" onerror="alert(1)" /><svg/onload=alert(1)><details open ontoggle=alert(1)>Content</details>';
      const clean = sanitizeHtml(dirty);
      assert.strictEqual(clean.includes("onerror"), false);
      assert.strictEqual(clean.includes("onload"), false);
      assert.strictEqual(clean.includes("ontoggle"), false);
      assert.strictEqual(clean.includes("<svg"), false);
      assert.strictEqual(clean.includes("<details"), false);
    });

    it("neutralizes javascript: URIs in links and enforces rel/target", () => {
      const dirty = '<a href="javascript:alert(document.cookie)">Malicious Link</a>';
      const clean = sanitizeHtml(dirty);
      assert.strictEqual(clean.includes("javascript:"), false);
      assert.strictEqual(clean.includes('href="#"'), true);
      assert.strictEqual(clean.includes('target="_blank"'), true);
      assert.strictEqual(clean.includes('rel="noopener noreferrer"'), true);
    });

    it("neutralizes mixed-case and whitespace-obfuscated script tags", () => {
      const dirty = '<sCrIpT src="//evil.com/payload.js"></ScRiPt><a hReF="  JaVaScRiPt:alert(1)">Click</a>';
      const clean = sanitizeHtml(dirty);
      assert.strictEqual(clean.toLowerCase().includes("script"), false);
      assert.strictEqual(clean.includes("payload.js"), false);
      assert.strictEqual(clean.includes("javascript:"), false);
    });

    it("preserves valid editorial rich-text elements (h2, p, lists, blockquote, figure, img)", () => {
      const valid = `
        <h2>Khunjerab Pass</h2>
        <p>The highest paved international border crossing at <strong>4,693 meters</strong>.</p>
        <ul><li>Biodiversity</li><li>Alpine fauna</li></ul>
        <blockquote>Regional heritage reference</blockquote>
        <figure class="editorial-figure">
          <img src="https://images.8bloggen.com/pass.webp" alt="Khunjerab" width="800" height="600" />
          <figcaption>Border monument</figcaption>
        </figure>
      `;
      const clean = sanitizeArticleHTML(valid);
      assert.strictEqual(clean.includes("<h2>Khunjerab Pass</h2>"), true);
      assert.strictEqual(clean.includes("<strong>4,693 meters</strong>"), true);
      assert.strictEqual(clean.includes("<ul><li>Biodiversity</li><li>Alpine fauna</li></ul>"), true);
      assert.strictEqual(clean.includes("<blockquote>Regional heritage reference</blockquote>"), true);
      assert.strictEqual(clean.includes("<figure"), true);
      assert.strictEqual(clean.includes("<figcaption>Border monument</figcaption>"), true);
      assert.strictEqual(clean.includes('loading="lazy"'), true);
    });
  });

  // -------------------------------------------------------------------------
  // 2. JWT IMMEDIATE REVOCATION & TOKEN VERSION TESTS
  // -------------------------------------------------------------------------
  describe("2. JWT Stale Privileges & Invalidation Tests", () => {
    const originalFindById = User.findById;

    afterEach(() => {
      User.findById = originalFindById;
    });

    it("rejects token when user.tokenVersion has been incremented (demotion/revocation)", async () => {
      const userId = "507f1f77bcf86cd799439011";
      // Token was signed with tokenVersion 0
      const token = jwt.sign(
        { id: userId, email: "admin@example.com", role: "admin", isAdmin: true, tokenVersion: 0 },
        process.env.JWT_SECRET
      );

      // In database, admin was demoted and tokenVersion incremented to 1
      User.findById = () => ({
        select: async () => ({
          _id: userId,
          role: "writer",
          isAdmin: false,
          isBlocked: false,
          tokenVersion: 1
        })
      });

      const res = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${token}`);

      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.body.error, "Token has been revoked. Please log in again.");
    });

    it("rejects token immediately when user account is blocked in DB", async () => {
      const userId = "507f1f77bcf86cd799439012";
      const token = jwt.sign(
        { id: userId, email: "spammer@example.com", role: "writer", isAdmin: false, tokenVersion: 0 },
        process.env.JWT_SECRET
      );

      User.findById = () => ({
        select: async () => ({
          _id: userId,
          role: "writer",
          isAdmin: false,
          isBlocked: true,
          tokenVersion: 0
        })
      });

      const res = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${token}`);

      assert.strictEqual(res.status, 403);
      assert.strictEqual(res.body.error, "Account access is currently restricted.");
    });

    it("rejects token when user account has been deleted in DB", async () => {
      const userId = "507f1f77bcf86cd799439013";
      const token = jwt.sign(
        { id: userId, email: "deleted@example.com", role: "writer", tokenVersion: 0 },
        process.env.JWT_SECRET
      );

      User.findById = () => ({
        select: async () => null
      });

      const res = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${token}`);

      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.body.error, "User account no longer exists.");
    });

    it("uses authoritative DB role rather than stale token role", async () => {
      const userId = "507f1f77bcf86cd799439014";
      // Forged or stale token claims admin
      const token = jwt.sign(
        { id: userId, email: "user@example.com", role: "admin", isAdmin: true, tokenVersion: 0 },
        process.env.JWT_SECRET
      );

      // DB says user is actually a standard writer
      User.findById = () => ({
        select: async () => ({
          _id: userId,
          name: "Real Writer",
          email: "user@example.com",
          role: "writer",
          isAdmin: false,
          isBlocked: false,
          trustTier: "NEW",
          tokenVersion: 0
        })
      });

      const res = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${token}`);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.user.role, "writer");
      assert.strictEqual(res.body.user.isAdmin, false);
    });
  });

  // -------------------------------------------------------------------------
  // 3. AD IMPRESSION RATE LIMITING & INPUT VALIDATION
  // -------------------------------------------------------------------------
  describe("3. Public Ad Impression Rate Limiting & Validation Tests", () => {
    it("rejects non-ObjectId creativeId with 400", async () => {
      const res = await request(app)
        .post("/api/public/ads/not-a-valid-id/impression")
        .send({ placement: "HOME_AFTER_LATEST" });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.recorded, false);
      assert.strictEqual(res.body.error, "Invalid creative identifier.");
    });

    it("handles valid ObjectId cleanly without server crash", async () => {
      const validId = new mongoose.Types.ObjectId().toString();
      const origFindById = AdCreative.findById;
      AdCreative.findById = async () => null;
      try {
        const res = await request(app)
          .post(`/api/public/ads/${validId}/impression`)
          .send({ placement: "HOME_AFTER_LATEST" });

        assert.ok([200, 400].includes(res.status));
        assert.strictEqual(typeof res.body.recorded, "boolean");
      } finally {
        AdCreative.findById = origFindById;
      }
    });
  });

  // -------------------------------------------------------------------------
  // 4. CATEGORY CASTERROR REGRESSION DEFENSE TESTS
  // -------------------------------------------------------------------------
  describe("4. Category CastError Prevention Tests", () => {
    it("GET /api/public/articles handles non-ObjectId category string safely without 500", async () => {
      const originalFind = Article.find;
      const originalCount = Article.countDocuments;
      const originalCatFindOne = Category.findOne;

      Category.findOne = async () => null;
      Article.find = () => ({
        sort: () => ({
          skip: () => ({
            limit: () => ({
              populate: () => ({
                populate: async () => []
              })
            })
          })
        })
      });
      Article.countDocuments = async () => 0;

      try {
        const res = await request(app)
          .get("/api/public/articles?category=places");

        assert.strictEqual(res.status, 200);
        assert.ok(Array.isArray(res.body.articles));
      } finally {
        Article.find = originalFind;
        Article.countDocuments = originalCount;
        Category.findOne = originalCatFindOne;
      }
    });

    it("GET /api/public/articles/search handles non-ObjectId category safely", async () => {
      const originalCatFindOne = Category.findOne;
      const originalFind = Article.find;
      const originalCount = Article.countDocuments;

      Category.findOne = async () => null;
      Article.find = () => ({
        sort: () => ({
          skip: () => ({
            limit: () => ({
              populate: () => ({
                populate: () => ({
                  populate: async () => []
                })
              })
            })
          })
        })
      });
      Article.countDocuments = async () => 0;

      try {
        const res = await request(app)
          .get("/api/public/search?q=hunza&category=culture");

        assert.strictEqual(res.status, 200);
        assert.ok(Array.isArray(res.body.results));
      } finally {
        Category.findOne = originalCatFindOne;
        Article.find = originalFind;
        Article.countDocuments = originalCount;
      }
    });
  });

  // -------------------------------------------------------------------------
  // 5. SSRF & DNS REBINDING TOCTOU DEFENSE TESTS
  // -------------------------------------------------------------------------
  describe("5. SSRF & Outbound URL Safety Tests", () => {
    it("strictly blocks private IPv4 loopback and link-local ranges", async () => {
      const loopback = await validateUrlSafety("http://127.0.0.1:8080/admin");
      assert.strictEqual(loopback.isSafe, false);

      const privateClassA = await validateUrlSafety("http://10.0.0.1/internal");
      assert.strictEqual(privateClassA.isSafe, false);

      const metadata = await validateUrlSafety("http://169.254.169.254/latest/meta-data");
      assert.strictEqual(metadata.isSafe, false);
    });

    it("strictly blocks IPv6 loopback and private ranges", async () => {
      const ipv6Loopback = await validateUrlSafety("http://[::1]/secret");
      assert.strictEqual(ipv6Loopback.isSafe, false);

      const ipv6Local = await validateUrlSafety("http://[fc00::1]/service");
      assert.strictEqual(ipv6Local.isSafe, false);
    });

    it("probeWebSource rejects dangerous targets before opening socket", async () => {
      const probeRes = await probeWebSource("http://127.0.0.1:3000/api");
      assert.strictEqual(probeRes.reachable, false);
      assert.ok(probeRes.error);
    });
  });

  // -------------------------------------------------------------------------
  // 6. PASSWORD SECURITY & ERROR PRIVACY TESTS
  // -------------------------------------------------------------------------
  describe("6. Password Security & Signup Policy Tests", () => {
    it("rejects signup with password shorter than 8 characters", async () => {
      const res = await request(app)
        .post("/api/auth/signup")
        .send({
          name: "Short Pwd User",
          email: "shortpwd@example.com",
          password: "short"
        });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.error, "Password must be at least 8 characters long.");
    });

    it("rejects signup with empty password", async () => {
      const res = await request(app)
        .post("/api/auth/signup")
        .send({
          name: "Empty Pwd User",
          email: "emptypwd@example.com",
          password: ""
        });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.error, "Name, email, and password are required.");
    });
  });

  // -------------------------------------------------------------------------
  // 7. LEGACY BLOG PRIVACY EXPOSURE TESTS
  // -------------------------------------------------------------------------
  describe("7. Legacy Blog Public Exposure Tests", () => {
    it("GET /api/blogs/all populates author without exposing email address", async () => {
      const originalFind = Blog.find;

      Blog.find = () => ({
        populate: (field, selectFields) => {
          assert.strictEqual(field, "author");
          assert.strictEqual(selectFields.includes("email"), false);
          return {
            sort: async () => [
              {
                _id: "blog-1",
                title: "Baltistan Travel",
                content: "<p>Text</p>",
                author: { _id: "author-1", name: "Regional Writer" }
              }
            ]
          };
        }
      });

      try {
        const res = await request(app).get("/api/blogs/all");
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.body[0].author.email, undefined);
        assert.strictEqual(res.body[0].author.name, "Regional Writer");
      } finally {
        Blog.find = originalFind;
      }
    });
  });
});
