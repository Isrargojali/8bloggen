// server/tests/phase8.test.js

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";
process.env.MEDIA_STORAGE_PROVIDER = "memory";

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const sharp = require("sharp");

const app = require("../index");
const Plan = require("../models/Plan");
const Subscription = require("../models/Subscription");
const SubscriptionEvent = require("../models/SubscriptionEvent");
const Article = require("../models/Article");
const ArticleRevision = require("../models/ArticleRevision");
const MediaAsset = require("../models/MediaAsset");
const Organization = require("../models/Organization");
const OrganizationMembership = require("../models/OrganizationMembership");
const User = require("../models/User");
const articleRepository = require("../modules/articles/article.repository");
const quotaService = require("../modules/quota/quota.service");
const articleService = require("../modules/articles/article.service");
const mediaService = require("../modules/media/media.service");
const { PLAN_TYPES } = require("../domain/planTypes");
const { QUOTA_ERROR_CODES } = require("../domain/quotaErrorCodes");

// Test User IDs
const USER_1_ID = "807f1f77bcf86cd799439301";
const USER_2_ID = "807f1f77bcf86cd799439302";
const ADMIN_USER_ID = "807f1f77bcf86cd799439303";
const ORG_OWNER_ID = "807f1f77bcf86cd799439304";
const ORG_WRITER_ID = "807f1f77bcf86cd799439305";
const OUTSIDER_ID = "807f1f77bcf86cd799439306";

// Test Org IDs
const TEST_ORG_ID = "807f1f77bcf86cd799439401";

// JWT Tokens
const user1Token = jwt.sign(
  { id: USER_1_ID, email: "contributor1@example.com", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);
const user2Token = jwt.sign(
  { id: USER_2_ID, email: "contributor2@example.com", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);
const adminToken = jwt.sign(
  { id: ADMIN_USER_ID, email: "admin@platform.com", role: "admin", isAdmin: true },
  process.env.JWT_SECRET
);
const orgOwnerToken = jwt.sign(
  { id: ORG_OWNER_ID, email: "owner@org.com", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);
const orgWriterToken = jwt.sign(
  { id: ORG_WRITER_ID, email: "writer@org.com", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);
const outsiderToken = jwt.sign(
  { id: OUTSIDER_ID, email: "outsider@other.com", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);

async function createValidJpegBuffer(width = 100, height = 100) {
  return sharp({
    create: { width, height, channels: 3, background: { r: 100, g: 150, b: 200 } }
  })
    .jpeg({ quality: 80 })
    .toBuffer();
}

describe("Phase 8 — Plans, Quotas & Subscription Foundation Tests", () => {
  let originalPlanFind;
  let originalPlanFindOne;
  let originalPlanFindById;
  let originalPlanCreate;
  let originalPlanSave;
  let originalSubFindOne;
  let originalSubCreate;
  let originalSubSave;
  let originalSubEventCreate;
  let originalSubEventFind;
  let originalArticleCount;
  let originalArticleFindById;
  let originalMediaAggregate;
  let originalMediaFind;
  let originalMediaCreate;
  let originalMediaSave;
  let originalOrgFindById;
  let originalOrgMembershipCount;
  let originalOrgMembershipFindOne;
  let originalUserFindById;
  let originalRepoFindArticleById;

  beforeEach(() => {
    originalPlanFind = Plan.find;
    originalPlanFindOne = Plan.findOne;
    originalPlanFindById = Plan.findById;
    originalPlanCreate = Plan.create;
    originalPlanSave = Plan.prototype.save;
    originalRepoFindArticleById = articleRepository.findArticleById;
    originalSubFindOne = Subscription.findOne;
    originalSubCreate = Subscription.create;
    originalSubSave = Subscription.prototype.save;

    Plan.prototype.save = async function () {
      if (!this._id) {
        this._id = "plan-" + Math.random().toString(36).substring(2, 9);
      }
      return this;
    };

    Subscription.prototype.save = async function () {
      if (!this._id) {
        this._id = new mongoose.Types.ObjectId();
      }
      return this;
    };
    originalSubEventCreate = SubscriptionEvent.create;
    originalSubEventFind = SubscriptionEvent.find;
    originalArticleCount = Article.countDocuments;
    originalArticleFindById = Article.findById;
    originalMediaAggregate = MediaAsset.aggregate;
    originalMediaFind = MediaAsset.find;
    originalMediaCreate = MediaAsset.create;
    originalMediaSave = MediaAsset.prototype.save;
    originalOrgFindById = Organization.findById;
    originalOrgMembershipCount = OrganizationMembership.countDocuments;
    originalOrgMembershipFindOne = OrganizationMembership.findOne;
    originalUserFindById = User.findById;

    // Default Org & Membership resolution
    Organization.findById = async (id) => {
      const idStr = String(id);
      if (idStr === TEST_ORG_ID) {
        return {
          _id: TEST_ORG_ID,
          name: "Test Cultural Society",
          slug: "test-cultural-society",
          status: "ACTIVE"
        };
      }
      return null;
    };

    OrganizationMembership.findOne = async (filter) => {
      const uId = String(filter.userId);
      const oId = String(filter.organizationId);
      if (oId === TEST_ORG_ID) {
        if (uId === ORG_OWNER_ID) {
          return {
            _id: "mem-owner",
            organizationId: TEST_ORG_ID,
            userId: ORG_OWNER_ID,
            role: "OWNER",
            status: "ACTIVE"
          };
        }
        if (uId === ORG_WRITER_ID) {
          return {
            _id: "mem-writer",
            organizationId: TEST_ORG_ID,
            userId: ORG_WRITER_ID,
            role: "WRITER",
            status: "ACTIVE"
          };
        }
      }
      return null;
    };
  });

  afterEach(() => {
    Plan.find = originalPlanFind;
    Plan.findOne = originalPlanFindOne;
    Plan.findById = originalPlanFindById;
    Plan.create = originalPlanCreate;
    Plan.prototype.save = originalPlanSave;
    Subscription.findOne = originalSubFindOne;
    Subscription.create = originalSubCreate;
    Subscription.prototype.save = originalSubSave;
    SubscriptionEvent.create = originalSubEventCreate;
    SubscriptionEvent.find = originalSubEventFind;
    Article.countDocuments = originalArticleCount;
    Article.findById = originalArticleFindById;
    MediaAsset.aggregate = originalMediaAggregate;
    MediaAsset.find = originalMediaFind;
    MediaAsset.create = originalMediaCreate;
    MediaAsset.prototype.save = originalMediaSave;
    Organization.findById = originalOrgFindById;
    OrganizationMembership.countDocuments = originalOrgMembershipCount;
    OrganizationMembership.findOne = originalOrgMembershipFindOne;
    User.findById = originalUserFindById;
    articleRepository.findArticleById = originalRepoFindArticleById;
  });

  // -------------------------------------------------------------
  // SUITE 1: PLAN MODEL & MANAGEMENT
  // -------------------------------------------------------------
  describe("1. Plan Management & API Authorization", () => {
    it("admin can create a valid personal plan", async () => {
      const mockCreated = {
        _id: "plan-pers-pro",
        name: "Personal Pro",
        slug: "personal-pro",
        type: "PERSONAL",
        price: 1500,
        currency: "PKR",
        billingPeriod: "MONTHLY",
        limits: {
          publishedArticles: 5,
          imagesPerArticle: 5,
          totalStorageBytes: 500 * 1024 * 1024
        },
        features: ["BASIC_PUBLISHING", "ADVANCED_MEDIA"],
        isActive: true,
        displayOrder: 2
      };

      Plan.findOne = async () => null;
      Plan.create = async (data) => ({ ...mockCreated, ...data });

      const res = await request(app)
        .post("/api/admin/plans")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Personal Pro",
          slug: "personal-pro",
          type: "PERSONAL",
          price: 1500,
          currency: "PKR",
          billingPeriod: "MONTHLY",
          limits: {
            publishedArticles: 5,
            imagesPerArticle: 5,
            totalStorageBytes: 524288000
          },
          features: ["BASIC_PUBLISHING", "ADVANCED_MEDIA"]
        });

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.plan.name, "Personal Pro");
      assert.strictEqual(res.body.plan.type, "PERSONAL");
    });

    it("admin can create a valid organization plan with seat limits", async () => {
      const mockCreated = {
        _id: "plan-org-growth",
        name: "Organization Growth",
        slug: "org-growth",
        type: "ORGANIZATION",
        price: 5000,
        currency: "PKR",
        billingPeriod: "MONTHLY",
        limits: {
          publishedArticles: 25,
          imagesPerArticle: 10,
          totalStorageBytes: 5 * 1024 * 1024 * 1024,
          organizationSeats: 15
        },
        features: ["ORGANIZATION_PUBLISHING", "ADVANCED_MEDIA"],
        isActive: true
      };

      Plan.findOne = async () => null;
      Plan.create = async (data) => ({ ...mockCreated, ...data });

      const res = await request(app)
        .post("/api/admin/plans")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Organization Growth",
          slug: "org-growth",
          type: "ORGANIZATION",
          price: 5000,
          limits: {
            publishedArticles: 25,
            imagesPerArticle: 10,
            totalStorageBytes: 5368709120,
            organizationSeats: 15
          }
        });

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.plan.limits.organizationSeats, 15);
    });

    it("non-admin contributor is rejected with 403 from plan management", async () => {
      const res = await request(app)
        .post("/api/admin/plans")
        .set("Authorization", `Bearer ${user1Token}`)
        .send({
          name: "Hacker Plan",
          slug: "hacker-plan",
          type: "PERSONAL"
        });

      assert.strictEqual(res.status, 403);
    });

    it("inactive plan is unavailable for public listing and new assignments", async () => {
      Plan.find = () => ({
        sort: () => Promise.resolve([
          { _id: "p1", name: "Active Plan", slug: "active", isActive: true, type: "PERSONAL" }
        ])
      });

      const res = await request(app).get("/api/plans?type=personal");
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.plans.length, 1);
      assert.strictEqual(res.body.plans[0].isActive, true);
    });
  });

  // -------------------------------------------------------------
  // SUITE 2: SUBSCRIPTION MODEL & ASSIGNMENT
  // -------------------------------------------------------------
  describe("2. Subscription Resolution & Manual Admin Assignment", () => {
    it("returns safe default Personal Free subscription when user has no explicit subscription", async () => {
      Subscription.findOne = () => ({
        populate: () => Promise.resolve(null)
      });
      Plan.findOne = async () => null; // Returns in-memory safe fallback

      const res = await request(app)
        .get("/api/subscriptions/me")
        .set("Authorization", `Bearer ${user1Token}`);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.subscription.plan.name, "Personal Free");
      assert.strictEqual(res.body.subscription.status, "ACTIVE");
      assert.strictEqual(res.body.subscription.entityType, "USER");
      assert.strictEqual(res.body.subscription.plan.limits.publishedArticles, 1);
    });

    it("regular user cannot modify their own subscription plan", async () => {
      // Trying to tamper via direct assign endpoint without admin role
      const res = await request(app)
        .post("/api/admin/subscriptions/assign-plan")
        .set("Authorization", `Bearer ${user1Token}`)
        .send({
          entityType: "USER",
          entityId: USER_1_ID,
          planId: "plan-pers-pro"
        });

      assert.strictEqual(res.status, 403);
    });

    it("admin can manually assign plan to user and records immutable audit event", async () => {
      let createdEvent = null;
      SubscriptionEvent.create = async (evt) => {
        createdEvent = evt;
        return { _id: "evt-123", ...evt };
      };

      const targetPlanId = "807f1f77bcf86cd799439901";
      const mockTargetPlan = {
        _id: targetPlanId,
        name: "Personal Pro",
        type: "PERSONAL",
        isActive: true,
        limits: { publishedArticles: 10, totalStorageBytes: 1073741824 }
      };

      Plan.findById = async () => mockTargetPlan;

      let savedSub = null;
      Subscription.findOne = () => {
        const p = Promise.resolve(null);
        p.populate = () => Promise.resolve(null);
        return p;
      };

      Subscription.create = async (doc) => {
        savedSub = { _id: "807f1f77bcf86cd799439902", ...doc, save: async function () { return this; } };
        return savedSub;
      };

      const res = await request(app)
        .post("/api/admin/subscriptions/assign-plan")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          entityType: "USER",
          entityId: USER_2_ID,
          planId: targetPlanId,
          reason: "Approved for specialized pilot research series"
        });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.subscription.planId, targetPlanId);
      assert.ok(createdEvent);
      assert.strictEqual(createdEvent.action, "PLAN_ASSIGNED");
      assert.strictEqual(createdEvent.entityType, "USER");
      assert.strictEqual(createdEvent.newPlanId, targetPlanId);
      assert.strictEqual(createdEvent.actorUserId, ADMIN_USER_ID);
    });
  });

  // -------------------------------------------------------------
  // SUITE 3: USAGE CALCULATION (SOURCE OF TRUTH)
  // -------------------------------------------------------------
  describe("3. Real-Time Source-of-Truth Usage Queries", () => {
    it("accurately counts personal published articles and aggregates media bytes", async () => {
      Article.countDocuments = async (filter) => {
        if (filter.contributorId === USER_1_ID && filter.status === "PUBLISHED") {
          return 1;
        }
        return 0;
      };

      MediaAsset.aggregate = async () => {
        return [{ _id: null, totalBytes: 15728640, count: 2 }]; // 15 MB
      };

      const usage = await quotaService.getPersonalUsage(USER_1_ID);
      assert.strictEqual(usage.publishedArticles, 1);
      assert.strictEqual(usage.storageBytes, 15728640);
      assert.strictEqual(usage.mediaCount, 2);
    });

    it("accurately calculates organization published articles, storage, and active seats", async () => {
      Article.countDocuments = async (filter) => {
        if (String(filter.organizationId) === TEST_ORG_ID && filter.status === "PUBLISHED") {
          return 4;
        }
        return 0;
      };

      OrganizationMembership.countDocuments = async (filter) => {
        if (String(filter.organizationId) === TEST_ORG_ID && filter.status === "ACTIVE") {
          return 3;
        }
        return 0;
      };

      MediaAsset.aggregate = async () => {
        return [{ _id: null, totalBytes: 83886080, count: 8 }]; // 80 MB
      };

      const usage = await quotaService.getOrganizationUsage(TEST_ORG_ID);
      assert.strictEqual(usage.publishedArticles, 4);
      assert.strictEqual(usage.seats, 3);
      assert.strictEqual(usage.storageBytes, 83886080);
    });
  });

  // -------------------------------------------------------------
  // SUITE 4: QUOTA ENFORCEMENT RULES
  // -------------------------------------------------------------
  describe("4. Server-Side Quota Enforcement Rules", () => {
    it("storage upload is blocked when incoming file exceeds remaining quota (403)", async () => {
      Subscription.findOne = () => ({
        populate: async () => ({
          _id: "sub-1",
          planId: {
            name: "Personal Free",
            type: "PERSONAL",
            limits: { totalStorageBytes: 50 * 1024 * 1024 } // 50MB limit
          }
        })
      });

      // User already reached 50 MB limit
      MediaAsset.aggregate = async () => [{ _id: null, totalBytes: 50 * 1024 * 1024, count: 5 }];

      const imgBuffer = await createValidJpegBuffer(100, 100);

      // Attempting to upload a buffer that pushes it over 50MB
      const res = await request(app)
        .post("/api/media")
        .set("Authorization", `Bearer ${user1Token}`)
        .field("altText", "Oversized upload relative to quota")
        .attach("file", imgBuffer, "test.jpg");

      // Verify rejection with structured code
      assert.strictEqual(res.status, 403);
      assert.strictEqual(res.body.error.code, QUOTA_ERROR_CODES.PLAN_STORAGE_LIMIT_REACHED);
    });

    it("storage upload is allowed when usage fits comfortably within quota", async () => {
      Subscription.findOne = () => ({
        populate: async () => ({
          _id: "sub-1",
          planId: {
            name: "Personal Free",
            type: "PERSONAL",
            limits: { totalStorageBytes: 100 * 1024 * 1024 } // 100MB limit
          }
        })
      });

      // User used 10MB
      MediaAsset.aggregate = async () => [{ _id: null, totalBytes: 10 * 1024 * 1024, count: 2 }];

      MediaAsset.prototype.save = async function () {
        this._id = "media-new-ok";
        return this;
      };

      const imgBuffer = await createValidJpegBuffer(50, 50);

      const res = await request(app)
        .post("/api/media")
        .set("Authorization", `Bearer ${user1Token}`)
        .field("altText", "Safe upload under quota")
        .attach("file", imgBuffer, "ok.jpg");

      assert.strictEqual(res.status, 201);
      assert.ok(res.body.asset.mimeType);
    });

    it("article publish is blocked when published article quota is exhausted", async () => {
      const mockArticle = {
        _id: "art-quota-test",
        contributorId: USER_1_ID,
        organizationId: null,
        currentRevisionId: "rev-1",
        status: "MODERATOR_REVIEW",
        save: async function () { return this; }
      };

      articleRepository.findArticleById = async () => mockArticle;

      // Quota limit is 1, and user already has 1 published article
      Subscription.findOne = () => ({
        populate: async () => ({
          planId: {
            limits: { publishedArticles: 1 }
          }
        })
      });
      Article.countDocuments = async () => 1;

      // Calling publishArticle directly
      await assert.rejects(
        async () => {
          await articleService.publishArticle(mockArticle._id);
        },
        (err) => {
          assert.strictEqual(err.code, QUOTA_ERROR_CODES.PLAN_ARTICLE_LIMIT_REACHED);
          assert.strictEqual(err.statusCode, 403);
          return true;
        }
      );

      // Verify commercial state was recorded on article without destroying editorial state
      assert.strictEqual(mockArticle.publicationEligibility.allowed, false);
      assert.strictEqual(mockArticle.publicationEligibility.reason, QUOTA_ERROR_CODES.PLAN_ARTICLE_LIMIT_REACHED);
      assert.strictEqual(mockArticle.status, "MODERATOR_REVIEW"); // Did NOT get marked as REJECTED!
    });

    it("organization member invitation is blocked when seat quota is reached", async () => {
      Subscription.findOne = () => ({
        populate: async () => ({
          planId: {
            limits: { organizationSeats: 2 }
          }
        })
      });

      // Already 2 active members
      OrganizationMembership.countDocuments = async () => 2;

      const res = await request(app)
        .post(`/api/organizations/${TEST_ORG_ID}/members/invite`)
        .set("Authorization", `Bearer ${orgOwnerToken}`)
        .send({
          email: "newmember@example.com",
          role: "WRITER"
        });

      assert.strictEqual(res.status, 403);
      assert.strictEqual(res.body.code, QUOTA_ERROR_CODES.PLAN_SEAT_LIMIT_REACHED);
    });

    it("article submission is blocked when revision exceeds unique image limit", async () => {
      Subscription.findOne = () => ({
        populate: async () => ({
          planId: {
            limits: { imagesPerArticle: 2 } // Limit 2 images
          }
        })
      });

      const article = {
        _id: "art-images-test",
        contributorId: USER_1_ID,
        organizationId: null,
        coverMediaId: "media-cover"
      };

      // 2 body images + 1 cover image = 3 unique images > 2
      const revision = {
        contentHTML: '<p>Text</p><img src="media-img-1" alt="Image 1" /><img src="media-img-2" alt="Image 2" />'
      };

      const result = await quotaService.validateArticleImageLimit(article, revision);
      assert.strictEqual(result.valid, false);
      assert.strictEqual(result.code, QUOTA_ERROR_CODES.PLAN_IMAGE_LIMIT_REACHED);
      assert.strictEqual(result.count, 3);
    });
  });

  // -------------------------------------------------------------
  // SUITE 5: DOWNGRADE SAFETY & OVER-LIMIT STATE
  // -------------------------------------------------------------
  describe("5. Downgrade Safety & Over-Limit Non-Destruction", () => {
    it("lowering storage limit below current usage blocks new uploads without deleting media", async () => {
      // User used 150MB, but plan limit was lowered to 100MB
      Subscription.findOne = () => ({
        populate: async () => ({
          planId: {
            limits: { totalStorageBytes: 100 * 1024 * 1024 }
          }
        })
      });
      MediaAsset.aggregate = async () => [{ _id: null, totalBytes: 150 * 1024 * 1024, count: 12 }];

      const snapshot = await quotaService.getPersonalUsageSnapshot(USER_1_ID);
      assert.strictEqual(snapshot.status, "OVER_LIMIT");
      assert.strictEqual(snapshot.warnings.storage.level, "DANGER");

      // Verify that canUploadMedia rejects new uploads
      const check = await quotaService.canUploadMedia({ userId: USER_1_ID, incomingSizeBytes: 500 });
      assert.strictEqual(check.allowed, false);
      assert.strictEqual(check.code, QUOTA_ERROR_CODES.PLAN_STORAGE_LIMIT_REACHED);
    });

    it("lowering seat limit below active members blocks new invites without removing members", async () => {
      // Organization has 5 active members, but plan limit lowered to 3
      Subscription.findOne = () => ({
        populate: async () => ({
          planId: {
            limits: { organizationSeats: 3 }
          }
        })
      });
      OrganizationMembership.countDocuments = async () => 5;

      const check = await quotaService.canInviteMember(TEST_ORG_ID);
      assert.strictEqual(check.allowed, false);
      assert.strictEqual(check.code, QUOTA_ERROR_CODES.PLAN_SEAT_LIMIT_REACHED);
    });
  });

  // -------------------------------------------------------------
  // SUITE 6: SECURITY & ISOLATION BOUNDARIES
  // -------------------------------------------------------------
  describe("6. Cross-Tenant Security & Direct API Enforcement", () => {
    it("non-member cannot access another organization's usage endpoint (403)", async () => {
      const res = await request(app)
        .get(`/api/organizations/${TEST_ORG_ID}/usage`)
        .set("Authorization", `Bearer ${outsiderToken}`);

      assert.strictEqual(res.status, 403);
    });

    it("organization writer cannot access organization subscription endpoint (403)", async () => {
      const res = await request(app)
        .get(`/api/organizations/${TEST_ORG_ID}/subscription`)
        .set("Authorization", `Bearer ${orgWriterToken}`);

      assert.strictEqual(res.status, 403);
    });

    it("organization owner can access organization subscription and usage", async () => {
      Subscription.findOne = () => ({
        populate: async () => ({
          _id: "sub-org",
          entityType: "ORGANIZATION",
          entityId: TEST_ORG_ID,
          status: "ACTIVE",
          planId: {
            name: "Organization Pilot",
            limits: { organizationSeats: 5 }
          }
        })
      });

      const res = await request(app)
        .get(`/api/organizations/${TEST_ORG_ID}/subscription`)
        .set("Authorization", `Bearer ${orgOwnerToken}`);

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.subscription.entityType, "ORGANIZATION");
    });
  });
});
