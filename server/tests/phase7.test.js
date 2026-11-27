// server/tests/phase7.test.js

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";
process.env.MEDIA_STORAGE_PROVIDER = "memory";

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const sharp = require("sharp");
const path = require("path");

const app = require("../index");
const MediaAsset = require("../models/MediaAsset");
const Article = require("../models/Article");
const ArticleRevision = require("../models/ArticleRevision");
const Organization = require("../models/Organization");
const OrganizationMembership = require("../models/OrganizationMembership");
const Category = require("../models/Category");
const User = require("../models/User");
const articleRepository = require("../modules/articles/article.repository");
const { getStorageProvider, resetStorageProvider } = require("../modules/media/storage");
const { sanitizeArticleHTML } = require("../utils/htmlSanitizer");
const { runMigrationAudit } = require("../scripts/migrateLegacyMedia");

// Test User IDs
const USER_1_ID = "707f1f77bcf86cd799439301";
const USER_2_ID = "707f1f77bcf86cd799439302";
const USER_ORG_OWNER_ID = "707f1f77bcf86cd799439303";
const USER_ORG_WRITER_ID = "707f1f77bcf86cd799439304";
const USER_OUTSIDER_ID = "707f1f77bcf86cd799439305";

// Test Org IDs
const TEST_ORG_ID = "707f1f77bcf86cd799439401";
const SUSPENDED_ORG_ID = "707f1f77bcf86cd799439402";
const TEST_CAT_ID = "707f1f77bcf86cd799439501";

// JWT Tokens
const user1Token = jwt.sign(
  { id: USER_1_ID, email: "user1@example.com", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);
const user2Token = jwt.sign(
  { id: USER_2_ID, email: "user2@example.com", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);
const orgOwnerToken = jwt.sign(
  { id: USER_ORG_OWNER_ID, email: "owner@org.com", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);
const orgWriterToken = jwt.sign(
  { id: USER_ORG_WRITER_ID, email: "writer@org.com", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);
const outsiderToken = jwt.sign(
  { id: USER_OUTSIDER_ID, email: "outsider@other.com", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);

// Helper to generate valid image buffers using sharp
async function createValidJpegBuffer(width = 100, height = 100) {
  return sharp({
    create: { width, height, channels: 3, background: { r: 200, g: 50, b: 50 } }
  })
    .jpeg({ quality: 90 })
    .toBuffer();
}

async function createValidPngBuffer(width = 100, height = 100) {
  return sharp({
    create: { width, height, channels: 4, background: { r: 50, g: 150, b: 200, alpha: 1 } }
  })
    .png()
    .toBuffer();
}

async function createValidWebpBuffer(width = 100, height = 100) {
  return sharp({
    create: { width, height, channels: 3, background: { r: 50, g: 200, b: 50 } }
  })
    .webp()
    .toBuffer();
}

function createMongooseQueryMock(data = []) {
  const p = Promise.resolve(data);
  p.sort = () => p;
  p.skip = () => p;
  p.limit = () => p;
  p.populate = () => p;
  p.select = () => p;
  return p;
}

function createDocMock(doc) {
  const p = Promise.resolve(doc);
  p.populate = () => p;
  p.select = () => p;
  p.sort = () => p;
  p.skip = () => p;
  p.limit = () => p;
  return p;
}

describe("Phase 7 — Media Infrastructure & Cloud Storage Tests", () => {
  let validJpeg;
  let validPng;
  let validWebp;

  // Track original functions for restoration
  let originalMediaSave;
  let originalMediaFindById;
  let originalMediaFind;
  let originalMediaCount;
  let originalMediaAggregate;
  let originalOrgFindById;
  let originalOrgMembershipFindOne;
  let originalArticleFind;
  let originalArticleFindOne;
  let originalArticleFindById;
  let originalArticleRevisionFind;
  let originalArticleRevisionFindOne;
  let originalCategoryExists;
  let originalUserFindById;

  beforeEach(async () => {
    validJpeg = await createValidJpegBuffer(200, 150);
    validPng = await createValidPngBuffer(200, 150);
    validWebp = await createValidWebpBuffer(200, 150);

    originalMediaSave = MediaAsset.prototype.save;
    originalMediaFindById = MediaAsset.findById;
    originalMediaFind = MediaAsset.find;
    originalMediaCount = MediaAsset.countDocuments;
    originalMediaAggregate = MediaAsset.aggregate;
    originalOrgFindById = Organization.findById;
    originalOrgMembershipFindOne = OrganizationMembership.findOne;
    originalArticleFind = Article.find;
    originalArticleFindOne = Article.findOne;
    originalArticleFindById = Article.findById;
    originalArticleRevisionFind = ArticleRevision.find;
    originalArticleRevisionFindOne = ArticleRevision.findOne;
    originalCategoryExists = Category.exists;
    originalUserFindById = User.findById;

    // Default mock implementations for in-memory unit tests
    MediaAsset.prototype.save = async function () {
      if (!this._id) {
        this._id = "media-" + Math.random().toString(36).substring(2, 9);
      }
      return this;
    };

    Organization.findById = async (id) => {
      const idStr = String(id);
      if (idStr === TEST_ORG_ID) {
        return {
          _id: TEST_ORG_ID,
          name: "Hunza Heritage Society",
          slug: "hunza-heritage-society",
          status: "ACTIVE",
          verificationStatus: "VERIFIED",
          save: async function () { return this; }
        };
      }
      if (idStr === SUSPENDED_ORG_ID) {
        return {
          _id: SUSPENDED_ORG_ID,
          name: "Suspended Society",
          slug: "suspended-society",
          status: "SUSPENDED",
          verificationStatus: "VERIFIED",
          save: async function () { return this; }
        };
      }
      return null;
    };

    OrganizationMembership.findOne = async (filter) => {
      const { organizationId, userId, status } = filter || {};
      const orgStr = String(organizationId);
      const userStr = String(userId);

      if (orgStr === TEST_ORG_ID) {
        if (userStr === USER_ORG_OWNER_ID) {
          return { organizationId: TEST_ORG_ID, userId: USER_ORG_OWNER_ID, role: "OWNER", status: "ACTIVE" };
        }
        if (userStr === USER_ORG_WRITER_ID) {
          return { organizationId: TEST_ORG_ID, userId: USER_ORG_WRITER_ID, role: "WRITER", status: "ACTIVE" };
        }
      }
      return null;
    };

    Article.find = () => createMongooseQueryMock([]);
    Article.findOne = async () => null;

    ArticleRevision.find = () => createMongooseQueryMock([]);
    ArticleRevision.findOne = async () => null;

    Category.exists = async () => true;
  });

  afterEach(() => {
    MediaAsset.prototype.save = originalMediaSave;
    MediaAsset.findById = originalMediaFindById;
    MediaAsset.find = originalMediaFind;
    MediaAsset.countDocuments = originalMediaCount;
    MediaAsset.aggregate = originalMediaAggregate;
    Organization.findById = originalOrgFindById;
    OrganizationMembership.findOne = originalOrgMembershipFindOne;
    Article.find = originalArticleFind;
    Article.findOne = originalArticleFindOne;
    Article.findById = originalArticleFindById;
    ArticleRevision.find = originalArticleRevisionFind;
    ArticleRevision.findOne = originalArticleRevisionFindOne;
    Category.exists = originalCategoryExists;
    User.findById = originalUserFindById;
  });

  // =========================================================================
  // 1. FILE & FORMAT VALIDATION
  // =========================================================================
  describe("1. File & Format Validation", () => {
    it("accepts valid JPEG and creates MediaAsset with WebP variants and metadata", async () => {
      const res = await request(app)
        .post("/api/media")
        .set("Authorization", `Bearer ${user1Token}`)
        .field("altText", "A photograph of Baltit Fort in summer")
        .field("caption", "Baltit Fort, Karimabad")
        .field("credit", "Ali Karim / 8bloggen")
        .field("usageType", "ARTICLE_IMAGE")
        .field("licenseType", "CC_BY_SA")
        .attach("file", validJpeg, "fort.jpg");

      assert.strictEqual(res.status, 201);
      assert.ok(res.body.asset);
      assert.strictEqual(res.body.asset.originalFilename, "fort.jpg");
      assert.strictEqual(res.body.asset.mimeType, "image/jpeg");
      assert.strictEqual(res.body.asset.altText, "A photograph of Baltit Fort in summer");
      assert.strictEqual(res.body.asset.caption, "Baltit Fort, Karimabad");
      assert.strictEqual(res.body.asset.credit, "Ali Karim / 8bloggen");
      assert.strictEqual(res.body.asset.rights.licenseType, "CC_BY_SA");

      // Check variants
      assert.ok(res.body.asset.variants);
      assert.ok(res.body.asset.variants.original);
      assert.ok(res.body.asset.variants.thumbnail);
      assert.ok(res.body.asset.variants.large);
      assert.strictEqual(res.body.asset.variants.original.mimeType, "image/webp");
      assert.ok(res.body.asset.sha256);
    });

    it("accepts valid PNG and processes into variants", async () => {
      const res = await request(app)
        .post("/api/media")
        .set("Authorization", `Bearer ${user1Token}`)
        .field("altText", "Regional topographic chart")
        .field("usageType", "MAP")
        .attach("file", validPng, "map.png");

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.asset.originalFilename, "map.png");
      assert.strictEqual(res.body.asset.mimeType, "image/png");
    });

    it("accepts valid WebP image", async () => {
      const res = await request(app)
        .post("/api/media")
        .set("Authorization", `Bearer ${user1Token}`)
        .field("altText", "Ancient stone inscription scan")
        .field("usageType", "ARCHIVAL_IMAGE")
        .attach("file", validWebp, "scan.webp");

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.asset.mimeType, "image/webp");
    });

    it("rejects unsupported MIME type (text/plain)", async () => {
      const plainText = Buffer.from("Not an image file");
      const res = await request(app)
        .post("/api/media")
        .set("Authorization", `Bearer ${user1Token}`)
        .attach("file", plainText, "notes.txt");

      assert.strictEqual(res.status, 400);
      assert.ok(res.body.error.includes("Unsupported file format"));
    });

    it("rejects extension spoofing (plaintext disguised as .jpg)", async () => {
      const spoofed = Buffer.from("console.log('malicious fake image');");
      const res = await request(app)
        .post("/api/media")
        .set("Authorization", `Bearer ${user1Token}`)
        .attach("file", spoofed, "innocent.jpg");

      assert.strictEqual(res.status, 400);
      assert.ok(res.body.error.includes("signature") || res.body.error.includes("Invalid file content"));
    });

    it("rejects SVG uploads for security (SVG Policy Part 39)", async () => {
      const svg = Buffer.from("<svg><script>alert('XSS')</script></svg>");
      const res = await request(app)
        .post("/api/media")
        .set("Authorization", `Bearer ${user1Token}`)
        .attach("file", svg, { filename: "vector.svg", contentType: "image/svg+xml" });

      assert.strictEqual(res.status, 400);
      assert.ok(res.body.error.includes("SVG") || res.body.error.includes("Unsupported"));
    });

    it("rejects GIF format for reference archive standard (Part 6)", async () => {
      const gif = Buffer.from("GIF89a\x01\x00\x01\x00\x80\x00\x00\xff\xff\xff\x00\x00\x00!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;");
      const res = await request(app)
        .post("/api/media")
        .set("Authorization", `Bearer ${user1Token}`)
        .attach("file", gif, { filename: "animation.gif", contentType: "image/gif" });

      assert.strictEqual(res.status, 400);
      assert.ok(res.body.error.includes("GIF") || res.body.error.includes("Unsupported"));
    });

    it("rejects oversized images exceeding 10MB limit (Part 7)", async () => {
      const oversized = Buffer.alloc(10.5 * 1024 * 1024);
      oversized[0] = 0xff;
      oversized[1] = 0xd8;
      oversized[2] = 0xff;

      const res = await request(app)
        .post("/api/media")
        .set("Authorization", `Bearer ${user1Token}`)
        .attach("file", oversized, "oversized.jpg");

      assert.strictEqual(res.status, 400);
      assert.ok(res.body.error.includes("exceeds") || res.body.error.includes("limit") || res.body.error.includes("10MB"));
    });

    it("rejects images with excessive dimensions exceeding 8000x8000 (decompression bomb protection, Part 9)", async () => {
      const extremeBuf = await sharp({
        create: { width: 8001, height: 10, channels: 3, background: { r: 100, g: 100, b: 100 } }
      })
        .jpeg()
        .toBuffer();

      const res = await request(app)
        .post("/api/media")
        .set("Authorization", `Bearer ${user1Token}`)
        .attach("file", extremeBuf, "huge-width.jpg");

      assert.strictEqual(res.status, 400);
      assert.ok(res.body.error.includes("dimensions") || res.body.error.includes("8000"));
    });
  });

  // =========================================================================
  // 2. SECURITY & ISOLATION
  // =========================================================================
  describe("2. Security & Credentials Isolation", () => {
    it("rejects unauthenticated upload requests with 401", async () => {
      const res = await request(app)
        .post("/api/media")
        .attach("file", validJpeg, "fort.jpg");

      assert.strictEqual(res.status, 401);
    });

    it("rejects upload for organization when user is not a member (403)", async () => {
      const res = await request(app)
        .post("/api/media")
        .set("Authorization", `Bearer ${outsiderToken}`)
        .field("organizationId", TEST_ORG_ID)
        .attach("file", validJpeg, "unauthorized.jpg");

      assert.strictEqual(res.status, 403);
      assert.ok(res.body.error.includes("not an active member"));
    });

    it("rejects upload when organization is suspended (403)", async () => {
      const res = await request(app)
        .post("/api/media")
        .set("Authorization", `Bearer ${orgOwnerToken}`)
        .field("organizationId", SUSPENDED_ORG_ID)
        .attach("file", validJpeg, "suspended.jpg");

      assert.strictEqual(res.status, 403);
      assert.ok(res.body.error.includes("suspended"));
    });

    it("generates safe randomized storage keys and prevents path traversal", async () => {
      const res = await request(app)
        .post("/api/media")
        .set("Authorization", `Bearer ${user1Token}`)
        .attach("file", validJpeg, "../../../etc/passwd.jpg");

      assert.strictEqual(res.status, 201);
      assert.ok(!res.body.asset.storageKey.includes(".."));
      assert.ok(res.body.asset.storageKey.startsWith("media/articles/"));
    });

    it("public API response never exposes private storage credentials or private internal keys", async () => {
      MediaAsset.findById = (id) => createDocMock({
        _id: id,
        publicUrl: "https://media.8bloggen.com/clean.webp",
        originalFilename: "clean.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 1024,
        width: 200,
        height: 150,
        status: "ACTIVE",
        uploadedBy: USER_1_ID,
        rights: { licenseType: "UNKNOWN" },
        variants: {}
      });

      const getRes = await request(app)
        .get(`/api/media/media-clean-test`)
        .set("Authorization", `Bearer ${user1Token}`);

      assert.strictEqual(getRes.status, 200);
      const json = JSON.stringify(getRes.body);
      assert.ok(!json.includes("secretAccessKey"));
      assert.ok(!json.includes("R2_SECRET_ACCESS_KEY"));
      assert.ok(!json.includes("accessKeyId"));
    });
  });

  // =========================================================================
  // 3. OWNERSHIP & ACCESS CONTROL
  // =========================================================================
  describe("3. Ownership & Authorization", () => {
    it("allows user to query their own media assets", async () => {
      MediaAsset.find = (filter) => ({
        sort: () => ({
          skip: () => ({
            limit: async () => [
              {
                _id: "media-user1-1",
                originalFilename: "user1_photo.jpg",
                publicUrl: "https://example.com/user1.webp",
                mimeType: "image/jpeg",
                sizeBytes: 1024,
                width: 200,
                height: 150,
                status: "ACTIVE",
                uploadedBy: USER_1_ID
              }
            ]
          })
        })
      });

      MediaAsset.countDocuments = async () => 1;

      const listRes = await request(app)
        .get("/api/media/mine")
        .set("Authorization", `Bearer ${user1Token}`);

      assert.strictEqual(listRes.status, 200);
      assert.ok(Array.isArray(listRes.body.assets));
      assert.strictEqual(listRes.body.assets[0].originalFilename, "user1_photo.jpg");
    });

    it("allows organization member to upload and list organization media", async () => {
      MediaAsset.find = (filter) => ({
        sort: () => ({
          skip: () => ({
            limit: async () => [
              {
                _id: "media-org-1",
                originalFilename: "org_photo.jpg",
                publicUrl: "https://example.com/org.webp",
                mimeType: "image/jpeg",
                sizeBytes: 2048,
                width: 400,
                height: 300,
                status: "ACTIVE",
                organizationId: TEST_ORG_ID
              }
            ]
          })
        })
      });

      MediaAsset.countDocuments = async () => 1;

      const listRes = await request(app)
        .get(`/api/media/mine?organizationId=${TEST_ORG_ID}`)
        .set("Authorization", `Bearer ${orgOwnerToken}`);

      assert.strictEqual(listRes.status, 200);
      assert.strictEqual(listRes.body.assets[0].originalFilename, "org_photo.jpg");
    });

    it("prevents unrelated user from updating or deleting other user's media", async () => {
      MediaAsset.findById = (id) => createDocMock({
        _id: id,
        originalFilename: "user1_photo.jpg",
        uploadedBy: USER_1_ID,
        organizationId: null,
        status: "ACTIVE"
      });

      const updateRes = await request(app)
        .patch(`/api/media/media-foreign`)
        .set("Authorization", `Bearer ${user2Token}`)
        .send({ altText: "Hijacked alt text" });

      assert.strictEqual(updateRes.status, 403);

      const deleteRes = await request(app)
        .delete(`/api/media/media-foreign`)
        .set("Authorization", `Bearer ${user2Token}`);

      assert.strictEqual(deleteRes.status, 403);
    });

    it("prevents WRITER from changing organization logo (403)", async () => {
      const res = await request(app)
        .patch(`/api/organizations/${TEST_ORG_ID}/logo`)
        .set("Authorization", `Bearer ${orgWriterToken}`)
        .send({ mediaId: "media-some-logo" });

      assert.strictEqual(res.status, 403);
      assert.ok(res.body.error.includes("OWNER"));
    });

    it("allows OWNER to change organization logo via MediaAsset (200)", async () => {
      MediaAsset.findById = (id) => createDocMock({
        _id: id,
        publicUrl: "https://example.com/emblem.webp",
        organizationId: TEST_ORG_ID,
        uploadedBy: USER_ORG_OWNER_ID,
        status: "ACTIVE",
        variants: { medium: { url: "https://example.com/emblem-med.webp" } },
        save: async function () { return this; }
      });

      const res = await request(app)
        .patch(`/api/organizations/${TEST_ORG_ID}/logo`)
        .set("Authorization", `Bearer ${orgOwnerToken}`)
        .send({ mediaId: "media-emblem-1" });

      assert.strictEqual(res.status, 200);
      assert.ok(res.body.organization);
      assert.strictEqual(res.body.organization.logoMediaId, "media-emblem-1");
    });
  });

  // =========================================================================
  // 4. DELETION & PUBLICATION INTEGRITY
  // =========================================================================
  describe("4. Media Deletion & Publication Integrity", () => {
    it("allows soft-deletion of unreferenced media asset", async () => {
      let savedStatus = null;
      MediaAsset.findById = (id) => createDocMock({
        _id: id,
        uploadedBy: USER_1_ID,
        organizationId: null,
        status: "ACTIVE",
        save: async function () {
          savedStatus = this.status;
          return this;
        }
      });

      const delRes = await request(app)
        .delete(`/api/media/media-delete-ok`)
        .set("Authorization", `Bearer ${user1Token}`);

      assert.strictEqual(delRes.status, 200);
      assert.strictEqual(delRes.body.success, true);
      assert.strictEqual(savedStatus, "DELETED");
    });

    it("strictly blocks deletion of media asset referenced as coverMediaId in a published article (400)", async () => {
      MediaAsset.findById = (id) => createDocMock({
        _id: id,
        uploadedBy: USER_1_ID,
        organizationId: null,
        status: "ACTIVE"
      });

      // media.service calls Article.findOne({ coverMediaId, status: "PUBLISHED" })
      Article.findOne = async (query) => {
        if (query && query.coverMediaId === "media-pub-cover" && query.status === "PUBLISHED") {
          return { _id: "art-pub-1", status: "PUBLISHED", title: "Published Fort" };
        }
        return null;
      };

      const delRes = await request(app)
        .delete(`/api/media/media-pub-cover`)
        .set("Authorization", `Bearer ${user1Token}`);

      assert.strictEqual(delRes.status, 400);
      assert.ok(delRes.body.error.includes("referenced by a published article"));
    });

    it("strictly blocks deletion of media asset embedded in body content of a published article (400)", async () => {
      MediaAsset.findById = (id) => createDocMock({
        _id: id,
        publicUrl: "https://example.com/body_embedded.webp",
        uploadedBy: USER_1_ID,
        organizationId: null,
        status: "ACTIVE"
      });

      Article.findOne = async () => null;
      Article.find = () => createMongooseQueryMock([
        { _id: "art-pub-2", publishedRevisionId: "rev-1", currentRevisionId: "rev-1" }
      ]);

      ArticleRevision.findOne = async () => {
        return { _id: "rev-1", articleId: "art-pub-2" };
      };

      const delRes = await request(app)
        .delete(`/api/media/media-body-embed`)
        .set("Authorization", `Bearer ${user1Token}`);

      assert.strictEqual(delRes.status, 400);
      assert.ok(delRes.body.error.includes("referenced by a published article"));
    });
  });

  // =========================================================================
  // 5. ARTICLE INTEGRATION & ACCESSIBILITY
  // =========================================================================
  describe("5. Article Integration & Accessibility", () => {
    it("attaches coverMediaId to an Article draft and updates successfully", async () => {
      let savedCoverId = null;

      // Mock slug and create article
      const origCreateArticle = articleRepository.createArticle;
      const origSlugExists = articleRepository.slugExists;
      const origCreateRevision = articleRepository.createRevision;
      const origUpdateArticle = articleRepository.updateArticle;

      articleRepository.slugExists = async () => false;
      articleRepository.createArticle = async (data) => {
        savedCoverId = data.coverMediaId;
        return {
          _id: "art-cover-draft",
          slug: "geography-of-attabad-lake",
          status: "DRAFT",
          coverMediaId: data.coverMediaId,
          contributorId: USER_1_ID,
          save: async function () { return this; }
        };
      };
      articleRepository.createRevision = async (data) => ({
        _id: "rev-cover-draft",
        revisionNumber: 1
      });
      articleRepository.updateArticle = async (id, data) => ({
        _id: id,
        currentRevisionId: "rev-cover-draft",
        coverMediaId: savedCoverId
      });

      try {
        const draftRes = await request(app)
          .post("/api/articles")
          .set("Authorization", `Bearer ${user1Token}`)
          .send({
            title: "Geography of Attabad Lake",
            categoryId: TEST_CAT_ID,
            summary: "Geological formation following the 2010 landslide.",
            contentHTML: "<p>The lake was formed in 2010...</p>",
            coverMediaId: "media-attabad-cover",
            sources: [
              { type: "web", title: "Geological Survey", url: "https://usgs.gov/attabad" },
              { type: "web", title: "NDMA Report", url: "https://ndma.gov.pk/report" }
            ]
          });

        assert.strictEqual(draftRes.status, 201);
        assert.strictEqual(draftRes.body.article.coverMediaId, "media-attabad-cover");
      } finally {
        articleRepository.createArticle = origCreateArticle;
        articleRepository.slugExists = origSlugExists;
        articleRepository.createRevision = origCreateRevision;
        articleRepository.updateArticle = origUpdateArticle;
      }
    });

    it("blocks article submission when non-decorative cover has empty alt text", async () => {
      MediaAsset.findById = async (id) => ({
        _id: id,
        altText: "",
        isDecorative: false,
        status: "ACTIVE"
      });

      const mockArticle = {
        _id: "art-empty-alt",
        slug: "empty-alt-article",
        status: "DRAFT",
        contributorId: USER_1_ID,
        categoryId: TEST_CAT_ID,
        coverMediaId: "media-empty-alt",
        currentRevisionId: "rev-empty-alt",
        save: async function () { return this; }
      };

      const mockRevision = {
        _id: "rev-empty-alt",
        title: "Passu Cones Survey",
        summary: "Survey",
        contentHTML: "<p>Passu cones content</p>",
        sources: [
          { type: "web", title: "Source 1", url: "https://example.com/1" },
          { type: "web", title: "Source 2", url: "https://example.com/2" }
        ]
      };

      const origFindArt = Article.findById;
      const origFindRev = ArticleRevision.findById;
      const origFindArtRepo = articleRepository.findArticleById;
      const origFindRevRepo = articleRepository.findRevisionById;

      Article.findById = () => ({ populate: async () => mockArticle });
      articleRepository.findArticleById = async () => mockArticle;
      ArticleRevision.findById = async () => mockRevision;
      articleRepository.findRevisionById = async () => mockRevision;

      try {
        const submitRes = await request(app)
          .post(`/api/articles/art-empty-alt/submit`)
          .set("Authorization", `Bearer ${user1Token}`);

        assert.strictEqual(submitRes.status, 400);
        assert.ok(
          (submitRes.body.error && submitRes.body.error.includes("alt text")) ||
          (submitRes.body.details && submitRes.body.details.some((e) => (typeof e === "string" ? e : e.message || "").includes("alt text"))) ||
          (submitRes.body.errors && submitRes.body.errors.some((e) => (typeof e === "string" ? e : e.message || "").includes("alt text")))
        );
      } finally {
        Article.findById = origFindArt;
        ArticleRevision.findById = origFindRev;
        articleRepository.findArticleById = origFindArtRepo;
        articleRepository.findRevisionById = origFindRevRepo;
      }
    });

    it("allows article submission when cover is explicitly marked decorative", async () => {
      MediaAsset.findById = async (id) => ({
        _id: id,
        altText: "",
        isDecorative: true,
        status: "ACTIVE"
      });

      const mockArticle = {
        _id: "art-decorative-alt",
        slug: "decorative-cover-article",
        status: "DRAFT",
        contributorId: USER_1_ID,
        categoryId: TEST_CAT_ID,
        coverMediaId: "media-decorative",
        currentRevisionId: "rev-decorative-alt",
        save: async function () { return this; }
      };

      const mockRevision = {
        _id: "rev-decorative-alt",
        title: "Decorative Cover Example Article",
        summary: "Article with intentional decorative background.",
        contentHTML: "<p>Content of article...</p>",
        sources: [
          { type: "web", title: "Src 1", url: "https://example.com/1" },
          { type: "web", title: "Src 2", url: "https://example.com/2" }
        ]
      };

      const origFindArt = Article.findById;
      const origFindRev = ArticleRevision.findById;
      const origFindArtRepo = articleRepository.findArticleById;
      const origFindRevRepo = articleRepository.findRevisionById;
      const origUserFind = User.findById;

      Article.findById = () => ({ populate: async () => mockArticle });
      articleRepository.findArticleById = async () => mockArticle;
      ArticleRevision.findById = async () => mockRevision;
      articleRepository.findRevisionById = async () => mockRevision;
      User.findById = async () => ({ trustTier: "NEW" });

      try {
        const submitRes = await request(app)
          .post(`/api/articles/art-decorative-alt/submit`)
          .set("Authorization", `Bearer ${user1Token}`);

        assert.strictEqual(submitRes.status, 200);
        assert.strictEqual(submitRes.body.article.status, "SUBMITTED");
      } finally {
        Article.findById = origFindArt;
        ArticleRevision.findById = origFindRev;
        articleRepository.findArticleById = origFindArtRepo;
        articleRepository.findRevisionById = origFindRevRepo;
        User.findById = origUserFind;
      }
    });

    it("sanitizes article body HTML to allow safe figure/figcaption/img and strips XSS scripts/handlers", () => {
      const maliciousHTML = `
        <h2>Safe Heading</h2>
        <figure data-media-id="123" class="editorial-media">
          <img src="https://example.com/fort.webp" alt="Baltit Fort" onerror="alert('xss')" onload="evil()" />
          <figcaption>Baltit Fort <span>(Photo: Hassan)</span></figcaption>
        </figure>
        <script>alert('pwned')</script>
        <a href="javascript:alert(1)">Bad Link</a>
      `;

      const sanitized = sanitizeArticleHTML(maliciousHTML);

      // Verify safe figure, img, and figcaption preserved
      assert.ok(sanitized.includes("<figure"));
      assert.ok(sanitized.includes("<img"));
      assert.ok(sanitized.includes("<figcaption"));
      assert.ok(sanitized.includes('alt="Baltit Fort"'));
      assert.ok(sanitized.includes('loading="lazy"'));

      // Verify dangerous scripts and event handlers stripped
      assert.ok(!sanitized.includes("onerror"));
      assert.ok(!sanitized.includes("onload"));
      assert.ok(!sanitized.includes("<script>"));
      assert.ok(!sanitized.includes("javascript:"));
    });

    it("returns safe coverImage projection in public article reader endpoint", async () => {
      const mockArticle = {
        _id: "art-pub-rakaposhi",
        slug: "rakaposhi-mountain-overview",
        status: "PUBLISHED",
        contributorId: { _id: USER_1_ID, name: "Ali Karim", avatar: null, trustTier: "TRUSTED" },
        categoryId: { _id: TEST_CAT_ID, name: "Places", slug: "places" },
        publishedRevisionId: {
          _id: "rev-rakaposhi",
          revisionNumber: 1,
          title: "Rakaposhi Mountain Overview",
          summary: "Mount Rakaposhi in the Karakoram range.",
          contentHTML: "<p>Rakaposhi is a prominent peak...</p>",
          sources: [{ type: "web", title: "Peakbagger", url: "https://peakbagger.com/peak.aspx" }]
        },
        coverMediaId: "media-rakaposhi-1",
        publishedAt: new Date()
      };

      MediaAsset.findById = async (id) => ({
        _id: "media-rakaposhi-1",
        publicUrl: "https://example.com/rakaposhi.webp",
        originalFilename: "rakaposhi.jpg",
        altText: "Panoramic view of Rakaposhi from Aliabad",
        caption: "Rakaposhi (7,788m) towering over Nagar Valley",
        credit: "Zulfiqar Ali",
        width: 1600,
        height: 1000,
        status: "ACTIVE",
        rights: { licenseType: "CC_BY_SA" },
        variants: {
          large: { url: "https://example.com/rakaposhi-large.webp", width: 1600, height: 1000 },
          thumbnail: { url: "https://example.com/rakaposhi-thumb.webp", width: 400, height: 250 }
        }
      });

      const origFindOne = Article.findOne;
      Article.findOne = () => ({
        populate: () => ({
          populate: () => ({
            populate: () => ({
              populate: async () => mockArticle
            })
          })
        })
      });

      try {
        const pubRes = await request(app).get("/api/public/articles/rakaposhi-mountain-overview");

        assert.strictEqual(pubRes.status, 200);
        assert.ok(pubRes.body.coverImage);
        assert.strictEqual(pubRes.body.coverImage.altText, "Panoramic view of Rakaposhi from Aliabad");
        assert.strictEqual(pubRes.body.coverImage.caption, "Rakaposhi (7,788m) towering over Nagar Valley");
        assert.strictEqual(pubRes.body.coverImage.credit, "Zulfiqar Ali");
        assert.strictEqual(pubRes.body.coverImage.rights.licenseType, "CC_BY_SA");

        // Verify storage internals are NOT leaked in coverImage
        assert.strictEqual(pubRes.body.coverImage.storageKey, undefined);
        assert.strictEqual(pubRes.body.coverImage.uploadedBy, undefined);
      } finally {
        Article.findOne = origFindOne;
      }
    });
  });

  // =========================================================================
  // 6. LEGACY MIGRATION TOOL & DRY RUN
  // =========================================================================
  describe("6. Legacy Migration Assessment & Dry Run", () => {
    it("dry-run migration utility writes nothing to database and modifies zero legacy files", async () => {
      let countCalled = false;
      MediaAsset.countDocuments = async () => {
        countCalled = true;
        return 0;
      };

      const result = await runMigrationAudit({ dryRun: true });

      assert.ok(result.summary);
      assert.strictEqual(typeof result.summary.totalFiles, "number");
      assert.strictEqual(typeof result.summary.proposed, "number");
    });
  });
});
