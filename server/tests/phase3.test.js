// server/tests/phase3.test.js

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../index");
const Category = require("../models/Category");
const articleRepository = require("../modules/articles/article.repository");
const { ARTICLE_STATUSES } = require("../domain/articleStatus");
const { CONTROLLED_CATEGORIES } = require("../domain/categoryKeys");

const CONTRIBUTOR_ID = "507f1f77bcf86cd799439011";
const OTHER_USER_ID = "507f1f77bcf86cd799439022";
const CATEGORY_ID = "507f1f77bcf86cd799439033";

const contributorToken = jwt.sign(
  { id: CONTRIBUTOR_ID, email: "contributor@example.com", isAdmin: false },
  process.env.JWT_SECRET
);

const otherToken = jwt.sign(
  { id: OTHER_USER_ID, email: "other@example.com", isAdmin: false },
  process.env.JWT_SECRET
);

describe("Phase 3 Contributor API & Submission Tests", () => {
  const originalFindArticleById = articleRepository.findArticleById;
  const originalFindRevisionById = articleRepository.findRevisionById;
  const originalFindArticlesByContributor = articleRepository.findArticlesByContributor;
  const originalCountContributorArticles = articleRepository.countContributorArticlesByStatus;
  const originalCategoryFind = Category.find;

  afterEach(() => {
    articleRepository.findArticleById = originalFindArticleById;
    articleRepository.findRevisionById = originalFindRevisionById;
    articleRepository.findArticlesByContributor = originalFindArticlesByContributor;
    articleRepository.countContributorArticlesByStatus = originalCountContributorArticles;
    Category.find = originalCategoryFind;
  });

  // 1. Category API Tests
  describe("Category API (GET /api/categories)", () => {
    it("returns exactly the six controlled categories sorted by displayOrder", async () => {
      Category.find = () => ({
        sort: () => ({
          select: async () => CONTROLLED_CATEGORIES.map((c) => ({
            _id: `cat-${c.key}`,
            key: c.key,
            name: c.name,
            slug: c.slug,
            description: c.description,
            displayOrder: c.displayOrder
          }))
        })
      });

      const res = await request(app).get("/api/categories");
      assert.strictEqual(res.status, 200);
      assert.ok(Array.isArray(res.body.categories));
      assert.strictEqual(res.body.categories.length, 6);

      const keys = res.body.categories.map((c) => c.key);
      assert.deepStrictEqual(keys, [
        "history",
        "places",
        "culture",
        "languages",
        "food",
        "people-data"
      ]);

      // Verify display order is monotonically increasing 1..6
      for (let i = 0; i < res.body.categories.length; i++) {
        assert.strictEqual(res.body.categories[i].displayOrder, i + 1);
      }

      // Arbitrary category #7 is absent
      assert.strictEqual(keys.includes("sports"), false);
      assert.strictEqual(keys.includes("crypto"), false);
    });
  });

  // 2. Contributor Article Listing Tests
  describe("Contributor Article Listing (GET /api/articles/mine)", () => {
    it("rejects unauthenticated request with 401", async () => {
      const res = await request(app).get("/api/articles/mine");
      assert.strictEqual(res.status, 401);
    });

    it("authenticated user receives only their own articles, with counts and pagination", async () => {
      const mockArticles = [
        {
          _id: "art-1",
          slug: "baltit-fort-history",
          status: ARTICLE_STATUSES.DRAFT,
          contributorId: CONTRIBUTOR_ID,
          categoryId: { _id: CATEGORY_ID, name: "History & Timeline", slug: "history-timeline", key: "history" },
          currentRevisionId: { revisionNumber: 1, title: "Baltit Fort History", sources: [] },
          updatedAt: new Date().toISOString()
        }
      ];

      articleRepository.findArticlesByContributor = async (contributorId, filter, pagination) => {
        assert.strictEqual(contributorId, CONTRIBUTOR_ID);
        return { articles: mockArticles, total: 1 };
      };

      articleRepository.countContributorArticlesByStatus = async (contributorId) => {
        assert.strictEqual(contributorId, CONTRIBUTOR_ID);
        return { DRAFT: 1, SUBMITTED: 0, NEEDS_CHANGES: 0, PUBLISHED: 0 };
      };

      const res = await request(app)
        .get("/api/articles/mine?page=1&pageSize=10")
        .set("Authorization", `Bearer ${contributorToken}`);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.articles.length, 1);
      assert.strictEqual(res.body.articles[0]._id, "art-1");
      assert.strictEqual(res.body.pagination.page, 1);
      assert.strictEqual(res.body.pagination.total, 1);
      assert.strictEqual(res.body.counts.DRAFT, 1);
    });

    it("filters contributor articles by status", async () => {
      let capturedFilter = null;
      articleRepository.findArticlesByContributor = async (contributorId, filter) => {
        capturedFilter = filter;
        return { articles: [], total: 0 };
      };
      articleRepository.countContributorArticlesByStatus = async () => ({
        DRAFT: 2, SUBMITTED: 1, NEEDS_CHANGES: 0, PUBLISHED: 0
      });

      const res = await request(app)
        .get("/api/articles/mine?status=submitted")
        .set("Authorization", `Bearer ${contributorToken}`);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(capturedFilter.status, "SUBMITTED");
    });
  });

  // 3. Draft Editing & Status Transitions
  describe("Draft Editing & Transition Tests", () => {
    it("owner may edit draft content", async () => {
      const mockArticle = {
        _id: "art-edit-1",
        contributorId: CONTRIBUTOR_ID,
        status: ARTICLE_STATUSES.DRAFT,
        categoryId: CATEGORY_ID,
        currentRevisionId: "rev-1",
        save: async function () { return this; }
      };

      const mockRevision = {
        _id: "rev-1",
        title: "Original Title",
        summary: "",
        contentHTML: "<p>Original</p>",
        sources: [],
        save: async function () { return this; }
      };

      articleRepository.findArticleById = async () => mockArticle;
      articleRepository.findRevisionById = async () => mockRevision;

      const res = await request(app)
        .patch("/api/articles/art-edit-1")
        .set("Authorization", `Bearer ${contributorToken}`)
        .send({
          title: "Updated Title for Draft",
          summary: "Updated editorial summary"
        });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(mockRevision.title, "Updated Title for Draft");
      assert.strictEqual(mockRevision.summary, "Updated editorial summary");
    });

    it("non-owner is blocked from editing draft (403)", async () => {
      const mockArticle = {
        _id: "art-edit-2",
        contributorId: CONTRIBUTOR_ID,
        status: ARTICLE_STATUSES.DRAFT,
        categoryId: CATEGORY_ID
      };

      articleRepository.findArticleById = async () => mockArticle;

      const res = await request(app)
        .patch("/api/articles/art-edit-2")
        .set("Authorization", `Bearer ${otherToken}`)
        .send({ title: "Intruder Edit" });

      assert.strictEqual(res.status, 403);
    });

    it("editing a SUBMITTED article reverts its status to DRAFT (Option B)", async () => {
      const mockArticle = {
        _id: "art-sub-1",
        contributorId: CONTRIBUTOR_ID,
        status: ARTICLE_STATUSES.SUBMITTED,
        categoryId: CATEGORY_ID,
        currentRevisionId: "rev-sub-1",
        save: async function () { return this; }
      };

      const mockRevision = {
        _id: "rev-sub-1",
        title: "Submitted Title",
        summary: "",
        contentHTML: "<p>Body</p>",
        sources: [],
        save: async function () { return this; }
      };

      articleRepository.findArticleById = async () => mockArticle;
      articleRepository.findRevisionById = async () => mockRevision;

      const res = await request(app)
        .patch("/api/articles/art-sub-1")
        .set("Authorization", `Bearer ${contributorToken}`)
        .send({ title: "Edited Submission Title" });

      assert.strictEqual(res.status, 200);
      // Status reverted from SUBMITTED back to DRAFT
      assert.strictEqual(mockArticle.status, ARTICLE_STATUSES.DRAFT);
    });

    it("cannot directly edit a PUBLISHED article through draft endpoint", async () => {
      const mockArticle = {
        _id: "art-pub-1",
        contributorId: CONTRIBUTOR_ID,
        status: ARTICLE_STATUSES.PUBLISHED,
        categoryId: CATEGORY_ID,
        save: async function () { return this; }
      };

      articleRepository.findArticleById = async () => mockArticle;

      const res = await request(app)
        .patch("/api/articles/art-pub-1")
        .set("Authorization", `Bearer ${contributorToken}`)
        .send({ title: "Direct edit to published" });

      assert.strictEqual(res.status, 400);
    });
  });

  // 4. Submission Endpoint Tests
  describe("Submission Endpoint (POST /api/articles/:id/submit)", () => {
    it("anonymous user is rejected with 401", async () => {
      const res = await request(app).post("/api/articles/art-sub-1/submit");
      assert.strictEqual(res.status, 401);
    });

    it("non-owner is rejected with 403", async () => {
      const mockArticle = {
        _id: "art-sub-2",
        contributorId: CONTRIBUTOR_ID,
        status: ARTICLE_STATUSES.DRAFT,
        categoryId: CATEGORY_ID
      };

      articleRepository.findArticleById = async () => mockArticle;

      const res = await request(app)
        .post("/api/articles/art-sub-2/submit")
        .set("Authorization", `Bearer ${otherToken}`);

      assert.strictEqual(res.status, 403);
    });

    it("rejects submission if fewer than 2 sources are attached", async () => {
      const mockArticle = {
        _id: "art-sub-3",
        contributorId: CONTRIBUTOR_ID,
        status: ARTICLE_STATUSES.DRAFT,
        categoryId: CATEGORY_ID,
        currentRevisionId: "rev-3"
      };

      const mockRevision = {
        _id: "rev-3",
        title: "Passu Cones Geography",
        contentHTML: "<h2>Passu Cones</h2><p>Spire-shaped peaks in Hunza Valley...</p>",
        sources: [
          {
            type: "web",
            title: "Passu Geography",
            url: "https://example.com/passu"
          }
        ]
      };

      articleRepository.findArticleById = async () => mockArticle;
      articleRepository.findRevisionById = async () => mockRevision;

      const res = await request(app)
        .post("/api/articles/art-sub-3/submit")
        .set("Authorization", `Bearer ${contributorToken}`);

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.valid, false);
      const minSourceErr = res.body.errors.find((e) => e.code === "MINIMUM_SOURCES_NOT_MET");
      assert.ok(minSourceErr, "Expected MINIMUM_SOURCES_NOT_MET error code");
    });

    it("rejects submission if web sources contain duplicate URLs", async () => {
      const mockArticle = {
        _id: "art-sub-4",
        contributorId: CONTRIBUTOR_ID,
        status: ARTICLE_STATUSES.DRAFT,
        categoryId: CATEGORY_ID,
        currentRevisionId: "rev-4"
      };

      const mockRevision = {
        _id: "rev-4",
        title: "Passu Cones Geography",
        contentHTML: "<p>Passu peaks information...</p>",
        sources: [
          { type: "web", title: "Passu Guide", url: "https://example.com/passu" },
          { type: "web", title: "Passu Guide Copy", url: "https://example.com/passu" }
        ]
      };

      articleRepository.findArticleById = async () => mockArticle;
      articleRepository.findRevisionById = async () => mockRevision;

      const res = await request(app)
        .post("/api/articles/art-sub-4/submit")
        .set("Authorization", `Bearer ${contributorToken}`);

      assert.strictEqual(res.status, 400);
      const dupErr = res.body.errors.find((e) => e.code === "DUPLICATE_SOURCE_URL");
      assert.ok(dupErr, "Expected DUPLICATE_SOURCE_URL error code");
    });

    it("rejects submission if oral source is missing required role", async () => {
      const mockArticle = {
        _id: "art-sub-5",
        contributorId: CONTRIBUTOR_ID,
        status: ARTICLE_STATUSES.DRAFT,
        categoryId: CATEGORY_ID,
        currentRevisionId: "rev-5"
      };

      const mockRevision = {
        _id: "rev-5",
        title: "Traditional Wakhi Music",
        contentHTML: "<p>Instruments and folklore of Wakhi community...</p>",
        sources: [
          { type: "web", title: "Wakhi Heritage Survey", url: "https://example.com/wakhi" },
          { type: "oral", personName: "Ali Madad", role: "" } // Role missing
        ]
      };

      articleRepository.findArticleById = async () => mockArticle;
      articleRepository.findRevisionById = async () => mockRevision;

      const res = await request(app)
        .post("/api/articles/art-sub-5/submit")
        .set("Authorization", `Bearer ${contributorToken}`);

      assert.strictEqual(res.status, 400);
      const roleErr = res.body.errors.find((e) => e.code === "ORAL_ROLE_REQUIRED");
      assert.ok(roleErr, "Expected ORAL_ROLE_REQUIRED error code");
    });

    it("rejects submission if content body is missing", async () => {
      const mockArticle = {
        _id: "art-sub-6",
        contributorId: CONTRIBUTOR_ID,
        status: ARTICLE_STATUSES.DRAFT,
        categoryId: CATEGORY_ID,
        currentRevisionId: "rev-6"
      };

      const mockRevision = {
        _id: "rev-6",
        title: "Empty Article",
        contentHTML: "<p></p>",
        sources: [
          { type: "web", title: "Source 1", url: "https://example.com/1" },
          { type: "web", title: "Source 2", url: "https://example.com/2" }
        ]
      };

      articleRepository.findArticleById = async () => mockArticle;
      articleRepository.findRevisionById = async () => mockRevision;

      const res = await request(app)
        .post("/api/articles/art-sub-6/submit")
        .set("Authorization", `Bearer ${contributorToken}`);

      assert.strictEqual(res.status, 400);
      const contentErr = res.body.errors.find((e) => e.code === "CONTENT_REQUIRED");
      assert.ok(contentErr, "Expected CONTENT_REQUIRED error code");
    });

    it("valid draft with 2 valid sources transitions to SUBMITTED and remains non-public", async () => {
      let saved = false;
      const mockArticle = {
        _id: "art-sub-valid",
        contributorId: CONTRIBUTOR_ID,
        status: ARTICLE_STATUSES.DRAFT,
        categoryId: CATEGORY_ID,
        currentRevisionId: "rev-valid",
        publishedAt: null,
        publishedRevisionId: null,
        save: async function () {
          saved = true;
          return this;
        }
      };

      const mockRevision = {
        _id: "rev-valid",
        title: "Traditional Architecture of Shigar Fort",
        summary: "Historical restoration and structural documentation of the 17th-century Raja Palace.",
        contentHTML: "<h2>Shigar Fort</h2><p>Constructed in the 17th century by the Raja of Shigar...</p>",
        sources: [
          {
            type: "web",
            title: "Aga Khan Cultural Service Pakistan - Shigar Restoration",
            url: "https://akdn.org/restoration-shigar-fort",
            publisher: "Aga Khan Historic Cities Programme"
          },
          {
            type: "oral",
            personName: "Ustad Ghulam Hassan",
            role: "Master Woodcarver and Restorer",
            interviewDate: "2024-05-12",
            location: "Shigar Valley",
            notes: "Documented timber assembly and stone masonry techniques."
          }
        ]
      };

      articleRepository.findArticleById = async () => mockArticle;
      articleRepository.findRevisionById = async () => mockRevision;

      const res = await request(app)
        .post("/api/articles/art-sub-valid/submit")
        .set("Authorization", `Bearer ${contributorToken}`);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.valid, true);
      assert.strictEqual(saved, true);
      // Status is SUBMITTED
      assert.strictEqual(mockArticle.status, ARTICLE_STATUSES.SUBMITTED);
      // Remains non-public
      assert.strictEqual(mockArticle.publishedAt, null);
      assert.strictEqual(mockArticle.publishedRevisionId, null);
    });

    it("submitting an already SUBMITTED article is rejected", async () => {
      const mockArticle = {
        _id: "art-sub-again",
        contributorId: CONTRIBUTOR_ID,
        status: ARTICLE_STATUSES.SUBMITTED,
        categoryId: CATEGORY_ID,
        currentRevisionId: "rev-again"
      };

      articleRepository.findArticleById = async () => mockArticle;

      const res = await request(app)
        .post("/api/articles/art-sub-again/submit")
        .set("Authorization", `Bearer ${contributorToken}`);

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.valid, false);
      const alreadySubErr = res.body.errors.find((e) => e.code === "ALREADY_SUBMITTED");
      assert.ok(alreadySubErr);
    });
  });
});
