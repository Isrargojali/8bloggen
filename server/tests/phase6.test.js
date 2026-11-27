// server/tests/phase6.test.js

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";

const { describe, it } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../index");

const Organization = require("../models/Organization");
const OrganizationMembership = require("../models/OrganizationMembership");
const OrganizationEvent = require("../models/OrganizationEvent");
const Article = require("../models/Article");
const ArticleRevision = require("../models/ArticleRevision");
const User = require("../models/User");
const Category = require("../models/Category");
const { ARTICLE_STATUSES } = require("../domain/articleStatus");
const { ORGANIZATION_ROLES } = require("../domain/organizationRoles");
const {
  ORGANIZATION_STATUSES,
  ORGANIZATION_VERIFICATION_STATUSES,
  MEMBERSHIP_STATUSES
} = require("../domain/organizationStatus");

const USER_OWNER_ID = "507f1f77bcf86cd799439101";
const USER_WRITER_ID = "507f1f77bcf86cd799439102";
const USER_EDITOR_ID = "507f1f77bcf86cd799439103";
const USER_OUTSIDER_ID = "507f1f77bcf86cd799439104";
const USER_ADMIN_ID = "507f1f77bcf86cd799439105";
const USER_MODERATOR_ID = "507f1f77bcf86cd799439106";

const ORG_ID_1 = "607f1f77bcf86cd799439201";
const ORG_ID_SUSPENDED = "607f1f77bcf86cd799439202";
const CAT_ID_1 = "507f1f77bcf86cd799439012";

const ownerToken = jwt.sign(
  { id: USER_OWNER_ID, email: "owner@gilgittimes.org", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);
const writerToken = jwt.sign(
  { id: USER_WRITER_ID, email: "writer@gilgittimes.org", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);
const editorToken = jwt.sign(
  { id: USER_EDITOR_ID, email: "editor@gilgittimes.org", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);
const outsiderToken = jwt.sign(
  { id: USER_OUTSIDER_ID, email: "outsider@other.org", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);
const adminToken = jwt.sign(
  { id: USER_ADMIN_ID, email: "admin@8bloggen.com", role: "admin", isAdmin: true },
  process.env.JWT_SECRET
);
const moderatorToken = jwt.sign(
  { id: USER_MODERATOR_ID, email: "mod@8bloggen.com", role: "moderator", isAdmin: false },
  process.env.JWT_SECRET
);

describe("Phase 6 — Organization Accounts & Publishing Identity Tests", () => {
  // ------------------------------------------------------------------
  // 1. Organization Creation & Initial Ownership (Part 1, 5, 6)
  // ------------------------------------------------------------------
  describe("Organization Creation & Ownership Flow (Part 1, 5, 6)", () => {
    it("authenticated user can create an organization and becomes initial OWNER (201)", async () => {
      const origFindExists = Organization.exists;
      const origOrgSave = Organization.prototype.save;
      const origMemSave = OrganizationMembership.prototype.save;
      const origEventCreate = OrganizationEvent.create;

      let savedOrg = null;
      let savedMembership = null;
      let recordedEvent = null;

      Organization.exists = async () => false;
      Organization.prototype.save = async function () {
        this._id = ORG_ID_1;
        savedOrg = this;
        return this;
      };
      OrganizationMembership.prototype.save = async function () {
        this._id = "membership-101";
        savedMembership = this;
        return this;
      };
      OrganizationEvent.create = async function (data) {
        recordedEvent = data;
        return data;
      };

      try {
        const res = await request(app)
          .post("/api/organizations")
          .set("Authorization", `Bearer ${ownerToken}`)
          .send({
            name: "Gilgit Times Reference Institute",
            description: "An independent regional research and documentation collective.",
            website: "https://gilgittimes.org",
            location: "Gilgit, Pakistan"
          });

        assert.strictEqual(res.statusCode, 201);
        assert.strictEqual(res.body.organization.name, "Gilgit Times Reference Institute");
        assert.strictEqual(res.body.organization.slug, "gilgit-times-reference-institute");
        assert.strictEqual(res.body.organization.verificationStatus, "PENDING");
        assert.strictEqual(res.body.organization.status, "ACTIVE");
        assert.strictEqual(res.body.membership.role, ORGANIZATION_ROLES.OWNER);

        assert.strictEqual(savedMembership.role, "OWNER");
        assert.strictEqual(savedMembership.status, "ACTIVE");
        assert.strictEqual(recordedEvent.action, "CREATED");
      } finally {
        Organization.exists = origFindExists;
        Organization.prototype.save = origOrgSave;
        OrganizationMembership.prototype.save = origMemSave;
        OrganizationEvent.create = origEventCreate;
      }
    });

    it("anonymous creation is strictly rejected (401)", async () => {
      const res = await request(app).post("/api/organizations").send({
        name: "Anonymous Collective",
        description: "Trying without token"
      });
      assert.strictEqual(res.statusCode, 401);
    });

    it("creation without required name or description returns 400", async () => {
      const res = await request(app)
        .post("/api/organizations")
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({
          name: "",
          description: "Missing name"
        });
      assert.strictEqual(res.statusCode, 400);
      assert.match(res.body.error, /name is required/i);
    });

    it("lists only active organizations that the user belongs to (GET /api/organizations/mine)", async () => {
      const origFind = OrganizationMembership.find;
      OrganizationMembership.find = () => ({
        populate: () => ({
          sort: async () => [
            {
              role: "OWNER",
              joinedAt: new Date("2026-01-01"),
              organizationId: {
                _id: ORG_ID_1,
                name: "Gilgit Times",
                slug: "gilgit-times",
                description: "Regional reference publisher",
                status: "ACTIVE",
                verificationStatus: "VERIFIED"
              }
            }
          ]
        })
      });

      try {
        const res = await request(app)
          .get("/api/organizations/mine")
          .set("Authorization", `Bearer ${ownerToken}`);

        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.body.organizations.length, 1);
        assert.strictEqual(res.body.organizations[0].name, "Gilgit Times");
        assert.strictEqual(res.body.organizations[0].role, "OWNER");
      } finally {
        OrganizationMembership.find = origFind;
      }
    });
  });

  // ------------------------------------------------------------------
  // 2. Organization Membership & Role Governance (Part 3, 4, 5, 10)
  // ------------------------------------------------------------------
  describe("Team Management & Ownership Constraints (Part 3, 4, 5, 10)", () => {
    it("Owner can invite an existing registered user to the team (201)", async () => {
      const origFindOrg = Organization.findById;
      const origFindMembership = OrganizationMembership.findOne;
      const origFindUser = User.findOne;
      const origMemSave = OrganizationMembership.prototype.save;
      const origEventCreate = OrganizationEvent.create;

      Organization.findById = async () => ({
        _id: ORG_ID_1,
        status: "ACTIVE"
      });

      // User's membership check in requireOrgRole
      let callCount = 0;
      OrganizationMembership.findOne = async () => {
        callCount++;
        if (callCount === 1) {
          // requireOrgRole check for OWNER
          return { role: "OWNER", status: "ACTIVE" };
        }
        // Target user not yet a member
        return null;
      };

      User.findOne = async () => ({
        _id: USER_WRITER_ID,
        name: "Ali Writer",
        email: "ali@gilgittimes.org",
        avatar: "",
        bio: "History writer"
      });

      OrganizationMembership.prototype.save = async function () {
        this._id = "membership-writer-1";
        return this;
      };
      OrganizationEvent.create = async (data) => data;

      try {
        const res = await request(app)
          .post(`/api/organizations/${ORG_ID_1}/members/invite`)
          .set("Authorization", `Bearer ${ownerToken}`)
          .send({
            email: "ali@gilgittimes.org",
            role: "WRITER"
          });

        assert.strictEqual(res.statusCode, 201);
        assert.strictEqual(res.body.member.role, "WRITER");
        assert.strictEqual(res.body.member.name, "Ali Writer");
      } finally {
        Organization.findById = origFindOrg;
        OrganizationMembership.findOne = origFindMembership;
        User.findOne = origFindUser;
        OrganizationMembership.prototype.save = origMemSave;
        OrganizationEvent.create = origEventCreate;
      }
    });

    it("Writer role cannot invite new members (403)", async () => {
      const origFindOrg = Organization.findById;
      const origFindMembership = OrganizationMembership.findOne;

      Organization.findById = async () => ({
        _id: ORG_ID_1,
        status: "ACTIVE"
      });
      OrganizationMembership.findOne = async () => ({
        role: "WRITER",
        status: "ACTIVE"
      });

      try {
        const res = await request(app)
          .post(`/api/organizations/${ORG_ID_1}/members/invite`)
          .set("Authorization", `Bearer ${writerToken}`)
          .send({
            email: "someone@example.com",
            role: "WRITER"
          });

        assert.strictEqual(res.statusCode, 403);
        assert.match(res.body.error, /Minimum role of OWNER required/i);
      } finally {
        Organization.findById = origFindOrg;
        OrganizationMembership.findOne = origFindMembership;
      }
    });

    it("Owner can update a member's role to EDITOR (200)", async () => {
      const origFindOrg = Organization.findById;
      const origFindMembership = OrganizationMembership.findOne;
      const origMemSave = OrganizationMembership.prototype.save;
      const origEventCreate = OrganizationEvent.create;

      Organization.findById = async () => ({
        _id: ORG_ID_1,
        status: "ACTIVE"
      });

      let call = 0;
      OrganizationMembership.findOne = async () => {
        call++;
        if (call === 1) return { role: "OWNER", status: "ACTIVE" }; // requireOrgRole
        return {
          _id: "mem-target",
          role: "WRITER",
          status: "ACTIVE",
          save: async function () {
            this.role = "EDITOR";
            return this;
          }
        };
      };
      OrganizationEvent.create = async (d) => d;

      try {
        const res = await request(app)
          .patch(`/api/organizations/${ORG_ID_1}/members/${USER_WRITER_ID}/role`)
          .set("Authorization", `Bearer ${ownerToken}`)
          .send({ role: "EDITOR" });

        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.body.membership.role, "EDITOR");
      } finally {
        Organization.findById = origFindOrg;
        OrganizationMembership.findOne = origFindMembership;
        OrganizationMembership.prototype.save = origMemSave;
        OrganizationEvent.create = origEventCreate;
      }
    });

    it("demoting the last active Owner is blocked with 400 (Part 5)", async () => {
      const origFindOrg = Organization.findById;
      const origFindMembership = OrganizationMembership.findOne;
      const origCount = OrganizationMembership.countDocuments;

      Organization.findById = async () => ({
        _id: ORG_ID_1,
        status: "ACTIVE"
      });

      let call = 0;
      OrganizationMembership.findOne = async () => {
        call++;
        if (call === 1) return { role: "OWNER", status: "ACTIVE" };
        return { role: "OWNER", status: "ACTIVE" };
      };
      OrganizationMembership.countDocuments = async () => 1; // Only 1 owner!

      try {
        const res = await request(app)
          .patch(`/api/organizations/${ORG_ID_1}/members/${USER_OWNER_ID}/role`)
          .set("Authorization", `Bearer ${ownerToken}`)
          .send({ role: "WRITER" });

        assert.strictEqual(res.statusCode, 400);
        assert.match(res.body.error, /Cannot demote the last Owner/i);
      } finally {
        Organization.findById = origFindOrg;
        OrganizationMembership.findOne = origFindMembership;
        OrganizationMembership.countDocuments = origCount;
      }
    });

    it("removing the last active Owner is blocked with 400 (Part 5)", async () => {
      const origFindMembership = OrganizationMembership.findOne;
      const origCount = OrganizationMembership.countDocuments;

      OrganizationMembership.findOne = async () => ({
        role: "OWNER",
        status: "ACTIVE"
      });
      OrganizationMembership.countDocuments = async () => 1;

      try {
        const res = await request(app)
          .delete(`/api/organizations/${ORG_ID_1}/members/${USER_OWNER_ID}`)
          .set("Authorization", `Bearer ${ownerToken}`);

        assert.strictEqual(res.statusCode, 400);
        assert.match(res.body.error, /Cannot remove the last Owner/i);
      } finally {
        OrganizationMembership.findOne = origFindMembership;
        OrganizationMembership.countDocuments = origCount;
      }
    });
  });

  // ------------------------------------------------------------------
  // 3. Organization Publishing Identity & Draft Controls (Part 19–25)
  // ------------------------------------------------------------------
  describe("Article Publishing Identity & Organization Draft Controls (Part 19–25)", () => {
    it("active member can create article draft under organization byline (201)", async () => {
      const origCatExists = Category.exists;
      const origOrgFind = Organization.findById;
      const origMemFind = OrganizationMembership.findOne;
      const origSlugExists = Article.exists;
      const origArticleSave = Article.prototype.save;
      const origRevisionSave = ArticleRevision.prototype.save;

      Category.exists = async () => true;
      Organization.findById = async () => ({
        _id: ORG_ID_1,
        status: "ACTIVE"
      });
      OrganizationMembership.findOne = async () => ({
        role: "WRITER",
        status: "ACTIVE"
      });
      Article.exists = async () => false;

      let createdArticle = null;
      Article.prototype.save = async function () {
        this._id = "art-org-draft-1";
        createdArticle = this;
        return this;
      };
      ArticleRevision.prototype.save = async function () {
        this._id = "rev-org-1";
        return this;
      };

      try {
        const res = await request(app)
          .post("/api/articles")
          .set("Authorization", `Bearer ${writerToken}`)
          .send({
            title: "Traditional Irrigation Systems of Hunza",
            contentHTML: "<p>Detailed historical reference on water management.</p>",
            categoryId: CAT_ID_1,
            organizationId: ORG_ID_1,
            publicBylineType: "organization"
          });

        assert.strictEqual(res.statusCode, 201);
        assert.strictEqual(res.body.article.publicBylineType, "organization");
        assert.strictEqual(res.body.article.organizationId.toString(), ORG_ID_1);
        assert.strictEqual(res.body.article.contributorId.toString(), USER_WRITER_ID);
        assert.strictEqual(createdArticle.contributorId.toString(), USER_WRITER_ID);
        assert.strictEqual(createdArticle.publicBylineModel, "Organization");
      } finally {
        Category.exists = origCatExists;
        Organization.findById = origOrgFind;
        OrganizationMembership.findOne = origMemFind;
        Article.exists = origSlugExists;
        Article.prototype.save = origArticleSave;
        ArticleRevision.prototype.save = origRevisionSave;
      }
    });

    it("non-member cannot publish or draft under organization byline (403)", async () => {
      const origCatExists = Category.exists;
      const origOrgFind = Organization.findById;
      const origMemFind = OrganizationMembership.findOne;
      const origArticleExists = Article.exists;

      Category.exists = async () => true;
      Article.exists = async () => false;
      Organization.findById = async () => ({
        _id: ORG_ID_1,
        status: "ACTIVE"
      });
      OrganizationMembership.findOne = async () => null; // Outsider is not a member!

      try {
        const res = await request(app)
          .post("/api/articles")
          .set("Authorization", `Bearer ${outsiderToken}`)
          .send({
            title: "Unauthorized Org Article",
            contentHTML: "<p>Text</p>",
            categoryId: CAT_ID_1,
            organizationId: ORG_ID_1,
            publicBylineType: "organization"
          });

        assert.strictEqual(res.statusCode, 403);
        assert.match(res.body.error, /do not hold an active membership/i);
      } finally {
        Category.exists = origCatExists;
        Organization.findById = origOrgFind;
        OrganizationMembership.findOne = origMemFind;
        Article.exists = origArticleExists;
      }
    });

    it("suspended organization cannot create or publish drafts (403)", async () => {
      const origCatExists = Category.exists;
      const origOrgFind = Organization.findById;
      const origArticleExists = Article.exists;

      Category.exists = async () => true;
      Article.exists = async () => false;
      Organization.findById = async () => ({
        _id: ORG_ID_SUSPENDED,
        status: "SUSPENDED"
      });

      try {
        const res = await request(app)
          .post("/api/articles")
          .set("Authorization", `Bearer ${ownerToken}`)
          .send({
            title: "Suspended Org Article",
            contentHTML: "<p>Text</p>",
            categoryId: CAT_ID_1,
            organizationId: ORG_ID_SUSPENDED,
            publicBylineType: "organization"
          });

        assert.strictEqual(res.statusCode, 403);
        assert.match(res.body.error, /organization is suspended/i);
      } finally {
        Category.exists = origCatExists;
        Organization.findById = origOrgFind;
        Article.exists = origArticleExists;
      }
    });
  });

  // ------------------------------------------------------------------
  // 4. Platform Admin Organization Review & Governance (Part 7, 8, 31)
  // ------------------------------------------------------------------
  describe("Admin Organization Review & Verification (Part 7, 8, 31)", () => {
    it("non-admin (e.g. moderator or writer) cannot access admin organization endpoints (403)", async () => {
      const res = await request(app)
        .get("/api/admin/organizations")
        .set("Authorization", `Bearer ${moderatorToken}`);

      assert.strictEqual(res.statusCode, 403);
    });

    it("Platform Admin can approve verification for an organization (200)", async () => {
      const origFindOrg = Organization.findById;
      const origOrgSave = Organization.prototype.save;
      const origEventCreate = OrganizationEvent.create;

      let savedOrg = null;
      let recordedEvent = null;

      Organization.findById = async () => {
        const org = new Organization({
          name: "Gilgit Times",
          slug: "gilgit-times",
          description: "Desc",
          status: "ACTIVE",
          verificationStatus: "PENDING",
          createdBy: USER_OWNER_ID
        });
        org._id = ORG_ID_1;
        org.save = async function () {
          savedOrg = this;
          return this;
        };
        return org;
      };

      OrganizationEvent.create = async (d) => {
        recordedEvent = d;
        return d;
      };

      try {
        const res = await request(app)
          .post(`/api/admin/organizations/${ORG_ID_1}/verify`)
          .set("Authorization", `Bearer ${adminToken}`);

        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.body.organization.verificationStatus, "VERIFIED");
        assert.strictEqual(savedOrg.verificationStatus, "VERIFIED");
        assert.strictEqual(savedOrg.verifiedBy.toString(), USER_ADMIN_ID);
        assert.strictEqual(recordedEvent.action, "VERIFIED");
      } finally {
        Organization.findById = origFindOrg;
        Organization.prototype.save = origOrgSave;
        OrganizationEvent.create = origEventCreate;
      }
    });

    it("Platform Admin can suspend and restore an organization (200)", async () => {
      const origFindOrg = Organization.findById;
      const origEventCreate = OrganizationEvent.create;

      let currentStatus = "ACTIVE";
      Organization.findById = async () => ({
        _id: ORG_ID_1,
        status: currentStatus,
        save: async function () {
          currentStatus = this.status;
          return this;
        }
      });
      OrganizationEvent.create = async (d) => d;

      try {
        // Suspend
        const resSuspend = await request(app)
          .post(`/api/admin/organizations/${ORG_ID_1}/suspend`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ reason: "Regulatory compliance check" });

        assert.strictEqual(resSuspend.statusCode, 200);
        assert.strictEqual(currentStatus, "SUSPENDED");

        // Restore
        const resRestore = await request(app)
          .post(`/api/admin/organizations/${ORG_ID_1}/restore`)
          .set("Authorization", `Bearer ${adminToken}`);

        assert.strictEqual(resRestore.statusCode, 200);
        assert.strictEqual(currentStatus, "ACTIVE");
      } finally {
        Organization.findById = origFindOrg;
        OrganizationEvent.create = origEventCreate;
      }
    });
  });

  // ------------------------------------------------------------------
  // 5. Public Organization Profile & Article Bylines (Part 26–30)
  // ------------------------------------------------------------------
  describe("Public Organization Profile & Projection Security (Part 26–30)", () => {
    it("public profile returns safe accredited organization details (200)", async () => {
      const origFindOrg = Organization.findOne;
      const origFindArticles = Article.find;
      const origCountArticles = Article.countDocuments;

      Organization.findOne = () => ({
        select: async () => ({
          _id: ORG_ID_1,
          name: "Gilgit Times",
          slug: "gilgit-times",
          description: "Authoritative regional publisher.",
          website: "https://gilgittimes.org",
          location: "Gilgit",
          verificationStatus: "VERIFIED",
          verifiedAt: new Date("2026-02-01"),
          createdAt: new Date("2026-01-01")
        })
      });

      Article.find = () => ({
        sort: () => ({
          skip: () => ({
            limit: () => ({
              populate: () => ({
                populate: () => ({
                  populate: async () => [
                    {
                      _id: "art-pub-1",
                      slug: "ancient-bridges-of-gilgit",
                      publishedAt: new Date(),
                      publishedRevisionId: {
                        title: "Ancient Bridges of Gilgit",
                        summary: "History of wooden suspension bridges.",
                        sources: [{ type: "web" }]
                      },
                      categoryId: { name: "History", slug: "history-timeline" },
                      contributorId: { name: "Ali Writer", avatar: "" }
                    }
                  ]
                })
              })
            })
          })
        })
      });

      Article.countDocuments = async () => 1;

      try {
        const res = await request(app).get("/api/public/organizations/gilgit-times");

        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.body.organization.name, "Gilgit Times");
        assert.strictEqual(res.body.organization.verificationStatus, "VERIFIED");
        assert.strictEqual(res.body.publishedCount, 1);
        assert.strictEqual(res.body.articles.length, 1);
        assert.strictEqual(res.body.articles[0].publicBylineType, "organization");
        assert.strictEqual(res.body.articles[0].organization.name, "Gilgit Times");

        // Verify private data is NOT exposed
        assert.strictEqual(res.body.organization.verificationNotes, undefined);
        assert.strictEqual(res.body.organization.members, undefined);
      } finally {
        Organization.findOne = origFindOrg;
        Article.find = origFindArticles;
        Article.countDocuments = origCountArticles;
      }
    });

    it("public profile returns 404 for unknown organization", async () => {
      const origFindOrg = Organization.findOne;
      Organization.findOne = () => ({
        select: async () => null
      });

      try {
        const res = await request(app).get("/api/public/organizations/non-existent-org");
        assert.strictEqual(res.statusCode, 404);
      } finally {
        Organization.findOne = origFindOrg;
      }
    });

    it("public sitemap and robots include organization reference entries (Part 30)", async () => {
      const origArticleFind = Article.find;
      const origCatFind = Category.find;
      const origOrgFind = Organization.find;

      Article.find = () => ({
        select: async () => [{ slug: "test-art", publishedAt: new Date() }]
      });
      Category.find = () => ({
        select: async () => [{ slug: "places" }]
      });
      Organization.find = () => ({
        select: async () => [{ slug: "gilgit-times" }]
      });

      try {
        // Sitemap
        const sitemapRes = await request(app).get("/api/public/sitemap.xml");
        assert.strictEqual(sitemapRes.statusCode, 200);
        assert.strictEqual(sitemapRes.text.includes("/organizations/gilgit-times"), true);

        // Robots
        const robotsRes = await request(app).get("/api/public/robots.txt");
        assert.strictEqual(robotsRes.statusCode, 200);
        assert.strictEqual(robotsRes.text.includes("Allow: /organizations/"), true);
      } finally {
        Article.find = origArticleFind;
        Category.find = origCatFind;
        Organization.find = origOrgFind;
      }
    });
  });
});
