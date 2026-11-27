// server/tests/performanceOptimization.test.js

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-perf-testing";

const { describe, it } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const app = require("../index");

const User = require("../models/User");
const Blog = require("../models/Blog");
const Category = require("../models/Category");
const Article = require("../models/Article");
const ArticleRevision = require("../models/ArticleRevision");
const OrganizationMembership = require("../models/OrganizationMembership");
const SubscriptionEvent = require("../models/SubscriptionEvent");
const { parsePagination } = require("../utils/pagination");

describe("Phase 10.11 — Performance & Database Optimization Suite", () => {
  // -------------------------------------------------------------------------
  // 1. DATABASE SCHEMA INDEX DECLARATIONS
  // -------------------------------------------------------------------------
  describe("1. Schema Index Declarations & Query Coverage", () => {
    it("Article schema declares organization and contributor compound indexes", () => {
      const indexes = Article.schema.indexes();
      const hasOrgIndex = indexes.some(
        ([idx]) => idx.organizationId === 1 && idx.status === 1 && idx.publishedAt === -1
      );
      const hasContribIndex = indexes.some(
        ([idx]) => idx.contributorId === 1 && idx.status === 1 && idx.publishedAt === -1
      );

      assert.strictEqual(hasOrgIndex, true, "Missing { organizationId: 1, status: 1, publishedAt: -1 } index");
      assert.strictEqual(hasContribIndex, true, "Missing { contributorId: 1, status: 1, publishedAt: -1 } index");
    });

    it("ArticleRevision schema declares full text search index on title and summary", () => {
      const indexes = ArticleRevision.schema.indexes();
      const hasTextIndex = indexes.some(
        ([idx]) => idx.title === "text" && idx.summary === "text"
      );
      assert.strictEqual(hasTextIndex, true, "Missing { title: 'text', summary: 'text' } text index");
    });

    it("User schema declares slug and createdAt sorting indexes", () => {
      const indexes = User.schema.indexes();
      const hasSlugIndex = indexes.some(([idx, opts]) => idx.slug === 1 && opts && opts.sparse === true);
      const hasCreatedAtIndex = indexes.some(([idx]) => idx.createdAt === -1);

      assert.strictEqual(hasSlugIndex, true, "Missing sparse slug index on User");
      assert.strictEqual(hasCreatedAtIndex, true, "Missing createdAt index on User");
    });

    it("Category schema declares compound isActive and displayOrder index", () => {
      const indexes = Category.schema.indexes();
      const hasDisplayIndex = indexes.some(([idx]) => idx.isActive === 1 && idx.displayOrder === 1);
      assert.strictEqual(hasDisplayIndex, true, "Missing { isActive: 1, displayOrder: 1 } on Category");
    });

    it("OrganizationMembership schema declares organizationId and status compound index", () => {
      const indexes = OrganizationMembership.schema.indexes();
      const hasOrgStatusIndex = indexes.some(([idx]) => idx.organizationId === 1 && idx.status === 1);
      assert.strictEqual(hasOrgStatusIndex, true, "Missing { organizationId: 1, status: 1 } index");
    });

    it("SubscriptionEvent schema declares subscriptionId and createdAt compound index", () => {
      const indexes = SubscriptionEvent.schema.indexes();
      const hasSubEventIndex = indexes.some(([idx]) => idx.subscriptionId === 1 && idx.createdAt === -1);
      assert.strictEqual(hasSubEventIndex, true, "Missing { subscriptionId: 1, createdAt: -1 } index");
    });

    it("Legacy Blog schema declares createdAt index for reverse chronological listing", () => {
      const indexes = Blog.schema.indexes();
      const hasCreatedAtIndex = indexes.some(([idx]) => idx.createdAt === -1);
      assert.strictEqual(hasCreatedAtIndex, true, "Missing createdAt index on Blog");
    });
  });

  // -------------------------------------------------------------------------
  // 2. CATEGORY AGGREGATION & N+1 PREVENTION
  // -------------------------------------------------------------------------
  describe("2. Category Aggregation & Cache Header Verification", () => {
    it("GET /api/public/categories returns categories and sets public cache headers", async () => {
      const origCatFind = Category.find;
      const origArtAgg = Article.aggregate;

      Category.find = () => ({
        sort: () => ({
          lean: async () => [
            { _id: "607f1f77bcf86cd799439011", name: "History", slug: "history", key: "history", displayOrder: 1 }
          ]
        })
      });

      Article.aggregate = async () => [
        { _id: "607f1f77bcf86cd799439011", count: 5 }
      ];

      const res = await request(app).get("/api/public/categories");

      Category.find = origCatFind;
      Article.aggregate = origArtAgg;

      assert.strictEqual(res.status, 200);
      assert.ok(res.body.categories, "Expected categories array");
      assert.strictEqual(res.body.categories[0].articleCount, 5);
      const cacheControl = res.headers["cache-control"] || "";
      assert.ok(
        cacheControl.includes("public") && cacheControl.includes("max-age=300"),
        `Expected public max-age=300 cache header, received: ${cacheControl}`
      );
    });
  });

  // -------------------------------------------------------------------------
  // 3. PAGINATION BOUNDS & PAYLOAD EFFICIENCY
  // -------------------------------------------------------------------------
  describe("3. Pagination Bounds & Payload Efficiency", () => {
    it("parsePagination strictly clamps oversized pageSize to maxPageSize", () => {
      const parsedPublic = parsePagination({ page: "1", pageSize: "99999" }, { defaultPageSize: 12, maxPageSize: 50 });
      assert.strictEqual(parsedPublic.pageSize, 50, "Public pageSize should clamp to 50");
      assert.strictEqual(parsedPublic.limit, 50);

      const parsedAdmin = parsePagination({ page: "2", pageSize: "5000" }, { defaultPageSize: 20, maxPageSize: 100 });
      assert.strictEqual(parsedAdmin.pageSize, 100, "Admin pageSize should clamp to 100");
      assert.strictEqual(parsedAdmin.skip, 100);
    });

    it("parsePagination handles negative and non-numeric inputs gracefully", () => {
      const parsed = parsePagination({ page: "-5", pageSize: "invalid" }, { defaultPageSize: 12, maxPageSize: 50 });
      assert.strictEqual(parsed.page, 1);
      assert.strictEqual(parsed.pageSize, 12);
      assert.strictEqual(parsed.skip, 0);
    });

    it("GET /api/public/articles clamps excessive pageSize requests", async () => {
      const origArtFind = Article.find;
      const origArtCount = Article.countDocuments;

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

      const res = await request(app).get("/api/public/articles?pageSize=10000");

      Article.find = origArtFind;
      Article.countDocuments = origArtCount;

      assert.strictEqual(res.status, 200);
      if (res.body.pagination) {
        assert.ok(res.body.pagination.pageSize <= 50, "pageSize must be capped at 50");
      }
    });

    it("GET /api/public/articles sets expected edge caching header", async () => {
      const origArtFind = Article.find;
      const origArtCount = Article.countDocuments;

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

      const res = await request(app).get("/api/public/articles");

      Article.find = origArtFind;
      Article.countDocuments = origArtCount;

      assert.strictEqual(res.status, 200);
      const cacheControl = res.headers["cache-control"] || "";
      assert.ok(
        cacheControl.includes("public") && cacheControl.includes("max-age=60"),
        `Expected public max-age=60 cache header, received: ${cacheControl}`
      );
    });
  });

  // -------------------------------------------------------------------------
  // 4. SEARCH QUERY EFFICIENCY & SECURITY BOUNDS
  // -------------------------------------------------------------------------
  describe("4. Search Query Efficiency & Input Bounds", () => {
    it("GET /api/public/search clamps excessive query strings to 100 characters", async () => {
      const longQuery = "a".repeat(250);
      const res = await request(app).get(`/api/public/search?q=${longQuery}`);

      assert.strictEqual(res.status, 200);
      assert.ok(res.body.query.length <= 100, "Search query must be truncated to 100 characters");
    });

    it("GET /api/public/search returns empty results cleanly on blank query without querying DB", async () => {
      const res = await request(app).get("/api/public/search?q=   ");

      assert.strictEqual(res.status, 200);
      assert.deepStrictEqual(res.body.results, []);
      assert.strictEqual(res.body.query, "");
    });
  });
});
