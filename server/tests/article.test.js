// server/tests/article.test.js

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../index");
const Article = require("../models/Article");
const ArticleRevision = require("../models/ArticleRevision");
const Category = require("../models/Category");
const articleService = require("../modules/articles/article.service");
const articleRepository = require("../modules/articles/article.repository");
const { ARTICLE_STATUSES } = require("../domain/articleStatus");

const CONTRIBUTOR_ID = "507f1f77bcf86cd799439011";
const OTHER_USER_ID = "507f1f77bcf86cd799439022";
const CATEGORY_ID = "507f1f77bcf86cd799439033";

const contributorToken = jwt.sign(
  { id: CONTRIBUTOR_ID, email: "contributor@example.com", isAdmin: false },
  process.env.JWT_SECRET
);

const otherToken = jwt.sign(
  { id: OTHER_USER_ID, email: "intruder@example.com", isAdmin: false },
  process.env.JWT_SECRET
);

describe("Article Domain & API Security Tests", () => {
  const originalArticleCreate = articleRepository.createArticle;
  const originalRevisionCreate = articleRepository.createRevision;
  const originalFindArticleById = articleRepository.findArticleById;
  const originalFindRevisionById = articleRepository.findRevisionById;
  const originalCategoryExists = Category.exists;
  const originalSlugExists = articleRepository.slugExists;

  afterEach(() => {
    articleRepository.createArticle = originalArticleCreate;
    articleRepository.createRevision = originalRevisionCreate;
    articleRepository.findArticleById = originalFindArticleById;
    articleRepository.findRevisionById = originalFindRevisionById;
    Category.exists = originalCategoryExists;
    articleRepository.slugExists = originalSlugExists;
  });

  it("anonymous request to create article draft is rejected with 401", async () => {
    const res = await request(app)
      .post("/api/articles")
      .send({
        title: "Unauthorized Draft",
        contentHTML: "<p>Content</p>",
        categoryId: CATEGORY_ID
      });

    assert.strictEqual(res.status, 401);
  });

  it("authenticated user creates draft, status is DRAFT, contributorId is taken from auth token", async () => {
    Category.exists = async () => true;
    articleRepository.slugExists = async () => false;

    let savedArticlePayload = null;
    let savedRevisionPayload = null;

    articleRepository.createArticle = async (data) => {
      savedArticlePayload = data;
      return {
        _id: "art-101",
        ...data,
        save: async function () { return this; }
      };
    };

    articleRepository.createRevision = async (data) => {
      savedRevisionPayload = data;
      return {
        _id: "rev-201",
        ...data,
        save: async function () { return this; }
      };
    };

    // Client maliciously attempts to send another user's contributorId
    const res = await request(app)
      .post("/api/articles")
      .set("Authorization", `Bearer ${contributorToken}`)
      .send({
        title: "Deosai National Park Ecosystem",
        contentHTML: "<h2>Deosai Plateau</h2><p>High altitude plateau biodiversity...</p>",
        categoryId: CATEGORY_ID,
        contributorId: OTHER_USER_ID // Should be ignored
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.article.status, ARTICLE_STATUSES.DRAFT);
    // Verified: contributorId comes strictly from authenticated user, not request payload
    assert.strictEqual(savedArticlePayload.contributorId, CONTRIBUTOR_ID);
    assert.strictEqual(savedRevisionPayload.contributorId, CONTRIBUTOR_ID);
    assert.strictEqual(savedRevisionPayload.revisionNumber, 1);
  });

  it("owner can read their own draft", async () => {
    articleRepository.findArticleById = async (id) => ({
      _id: id,
      title: "Private Research Notes",
      status: ARTICLE_STATUSES.DRAFT,
      contributorId: { toString: () => CONTRIBUTOR_ID },
      currentRevisionId: "rev-1"
    });

    articleRepository.findRevisionById = async (revId) => ({
      _id: revId,
      title: "Private Research Notes",
      contentHTML: "<p>Secret notes</p>"
    });

    const res = await request(app)
      .get("/api/articles/art-101")
      .set("Authorization", `Bearer ${contributorToken}`);

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.article._id, "art-101");
  });

  it("non-owner cannot read another user's private draft (403)", async () => {
    articleRepository.findArticleById = async (id) => ({
      _id: id,
      title: "Author's Private Draft",
      status: ARTICLE_STATUSES.DRAFT,
      contributorId: { toString: () => CONTRIBUTOR_ID } // Owned by CONTRIBUTOR_ID
    });

    const res = await request(app)
      .get("/api/articles/art-101")
      .set("Authorization", `Bearer ${otherToken}`); // Requested by OTHER_USER_ID

    assert.strictEqual(res.status, 403);
    assert.ok(res.body.error.includes("Access denied"));
  });

  it("non-owner cannot update another user's draft (403)", async () => {
    articleRepository.findArticleById = async (id) => ({
      _id: id,
      title: "Author's Draft",
      status: ARTICLE_STATUSES.DRAFT,
      contributorId: { toString: () => CONTRIBUTOR_ID }
    });

    const res = await request(app)
      .patch("/api/articles/art-101")
      .set("Authorization", `Bearer ${otherToken}`)
      .send({ title: "Hacked Title" });

    assert.strictEqual(res.status, 403);
    assert.ok(res.body.error.includes("Access denied"));
  });

  it("creating subsequent revision increments revision number to 2", async () => {
    articleRepository.findArticleById = async (id) => ({
      _id: id,
      contributorId: { toString: () => CONTRIBUTOR_ID },
      currentRevisionId: "rev-1",
      save: async function () { return this; }
    });

    articleRepository.findLatestRevision = async (articleId) => ({
      _id: "rev-1",
      articleId,
      revisionNumber: 1
    });

    let savedRevision = null;
    articleRepository.createRevision = async (data) => {
      savedRevision = data;
      return { _id: "rev-2", ...data };
    };

    const res = await request(app)
      .post("/api/articles/art-101/revisions")
      .set("Authorization", `Bearer ${contributorToken}`)
      .send({
        title: "Deosai Updated Title",
        contentHTML: "<p>Expanded flora and fauna content</p>",
        changeNote: "Added references and bird species list"
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(savedRevision.revisionNumber, 2);
    assert.strictEqual(savedRevision.changeNote, "Added references and bird species list");
  });

  it("ArticleRevision rejects duplicate (articleId, revisionNumber) in schema index definition", () => {
    const indexes = ArticleRevision.schema.indexes();
    const hasUniqueCompound = indexes.some(
      ([fields, options]) => fields.articleId === 1 && fields.revisionNumber === 1 && options.unique === true
    );
    assert.strictEqual(hasUniqueCompound, true, "ArticleRevision must enforce unique compound index on { articleId, revisionNumber }");
  });
});
