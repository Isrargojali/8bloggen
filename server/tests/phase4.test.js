// server/tests/phase4.test.js

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";

const { describe, it } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../index");

const {
  isPrivateIPv4,
  isPrivateIPv6,
  validateUrlSafety,
  BLOCKED_DOMAINS
} = require("../services/urlSafetyService");

const verificationService = require("../modules/verification/verification.service");
const claimSupportProvider = require("../modules/verification/claimSupportProvider");
const Article = require("../models/Article");
const ArticleRevision = require("../models/ArticleRevision");
const User = require("../models/User");
const Category = require("../models/Category");
const VerificationEvent = require("../models/VerificationEvent");
const ModerationEvent = require("../models/ModerationEvent");
const TrustEvent = require("../models/TrustEvent");
const { ARTICLE_STATUSES } = require("../domain/articleStatus");
const { TRUST_TIERS } = require("../domain/trustTiers");
const { VERIFICATION_STATES } = require("../domain/verificationStates");

const WRITER_ID = "507f1f77bcf86cd799439001";
const MODERATOR_ID = "507f1f77bcf86cd799439002";
const ADMIN_ID = "507f1f77bcf86cd799439003";

const writerToken = jwt.sign(
  { id: WRITER_ID, email: "writer@example.com", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);

const moderatorToken = jwt.sign(
  { id: MODERATOR_ID, email: "moderator@example.com", role: "moderator", isAdmin: false },
  process.env.JWT_SECRET
);

const adminToken = jwt.sign(
  { id: ADMIN_ID, email: "admin@example.com", role: "admin", isAdmin: true },
  process.env.JWT_SECRET
);

describe("Phase 4 — Source Verification & Moderation Tests", () => {
  // ------------------------------------------------------------------
  // 1. SSRF & URL Safety Unit Tests (Part 42)
  // ------------------------------------------------------------------
  describe("SSRF Security & URL Safety (Part 9 & 42)", () => {
    it("detects and blocks loopback IPv4 addresses (127.0.0.1, 127.0.1.5)", () => {
      assert.strictEqual(isPrivateIPv4("127.0.0.1"), true);
      assert.strictEqual(isPrivateIPv4("127.0.1.5"), true);
    });

    it("detects and blocks Class A, B, and C private IPv4 ranges", () => {
      assert.strictEqual(isPrivateIPv4("10.0.0.1"), true);
      assert.strictEqual(isPrivateIPv4("10.254.1.1"), true);
      assert.strictEqual(isPrivateIPv4("172.16.0.1"), true);
      assert.strictEqual(isPrivateIPv4("172.31.255.254"), true);
      assert.strictEqual(isPrivateIPv4("192.168.1.1"), true);
    });

    it("detects and blocks link-local and cloud metadata endpoint (169.254.169.254)", () => {
      assert.strictEqual(isPrivateIPv4("169.254.169.254"), true);
      assert.strictEqual(isPrivateIPv4("169.254.1.1"), true);
    });

    it("detects and blocks IPv6 loopback (::1) and link-local ranges", () => {
      assert.strictEqual(isPrivateIPv6("::1"), true);
      assert.strictEqual(isPrivateIPv6("fe80::1"), true);
      assert.strictEqual(isPrivateIPv6("fc00::1"), true);
    });

    it("permits legitimate public IPv4 addresses", () => {
      assert.strictEqual(isPrivateIPv4("8.8.8.8"), false);
      assert.strictEqual(isPrivateIPv4("151.101.1.69"), false);
      assert.strictEqual(isPrivateIPv4("104.26.10.78"), false);
    });

    it("validateUrlSafety rejects non-http/https protocols", async () => {
      const ftpCheck = await validateUrlSafety("ftp://example.com/file");
      assert.strictEqual(ftpCheck.isSafe, false);

      const fileCheck = await validateUrlSafety("file:///etc/passwd");
      assert.strictEqual(fileCheck.isSafe, false);

      const gopherCheck = await validateUrlSafety("gopher://localhost");
      assert.strictEqual(gopherCheck.isSafe, false);
    });

    it("validateUrlSafety rejects localhost and internal hostname patterns", async () => {
      const localhostCheck = await validateUrlSafety("http://localhost/api");
      assert.strictEqual(localhostCheck.isSafe, false);

      const dotLocalCheck = await validateUrlSafety("http://internal-service.local/data");
      assert.strictEqual(dotLocalCheck.isSafe, false);

      const metaCheck = await validateUrlSafety("http://metadata.google.internal/computeMetadata/v1/");
      assert.strictEqual(metaCheck.isSafe, false);
    });

    it("validateUrlSafety rejects configured blocked spam/malicious domains", async () => {
      const blockedCheck = await validateUrlSafety("https://spam-source.net/article");
      assert.strictEqual(blockedCheck.isSafe, false);
    });
  });

  // ------------------------------------------------------------------
  // 2. Role Authorization Middleware Tests (Part 19)
  // ------------------------------------------------------------------
  describe("Role Authorization (Part 18 & 19)", () => {
    it("writer cannot access moderation queue (403)", async () => {
      const res = await request(app)
        .get("/api/moderation/queue")
        .set("Authorization", `Bearer ${writerToken}`);
      assert.strictEqual(res.status, 403);
    });

    it("moderator can access moderation queue (200)", async () => {
      const originalFind = Article.find;
      const originalCount = Article.countDocuments;
      Article.find = () => ({
        sort: () => ({
          skip: () => ({
            limit: () => ({
              populate: () => ({
                populate: () => ({
                  populate: () => ({
                    populate: async () => []
                  })
                })
              })
            })
          })
        })
      });
      Article.countDocuments = async () => 0;

      const res = await request(app)
        .get("/api/moderation/queue")
        .set("Authorization", `Bearer ${moderatorToken}`);

      Article.find = originalFind;
      Article.countDocuments = originalCount;

      assert.strictEqual(res.status, 200);
      assert.ok(Array.isArray(res.body.queue));
    });

    it("admin can access moderation queue (200)", async () => {
      const originalFind = Article.find;
      const originalCount = Article.countDocuments;
      Article.find = () => ({
        sort: () => ({
          skip: () => ({
            limit: () => ({
              populate: () => ({
                populate: () => ({
                  populate: () => ({
                    populate: async () => []
                  })
                })
              })
            })
          })
        })
      });
      Article.countDocuments = async () => 0;

      const res = await request(app)
        .get("/api/moderation/queue")
        .set("Authorization", `Bearer ${adminToken}`);

      Article.find = originalFind;
      Article.countDocuments = originalCount;

      assert.strictEqual(res.status, 200);
    });
  });

  // ------------------------------------------------------------------
  // 3. Verification Pipeline & Routing Rules (Part 7–15)
  // ------------------------------------------------------------------
  describe("Verification Pipeline Routing (Part 7–15)", () => {
    it("Stage 0 failure routes article to NEEDS_CHANGES and logs VerificationEvent", async () => {
      const mockArticle = {
        _id: "art-test-s0",
        currentRevisionId: "rev-test-s0",
        contributorId: WRITER_ID,
        status: ARTICLE_STATUSES.SUBMITTED,
        save: async function () { return this; }
      };

      const mockRevision = {
        _id: "rev-test-s0",
        title: "", // Missing title -> fails Stage 0
        contentHTML: "<p>Valid content body text</p>",
        sources: [
          { type: "web", title: "Source 1", url: "https://example.com/1" },
          { type: "web", title: "Source 2", url: "https://example.com/2" }
        ]
      };

      const originalFindArt = Article.findById;
      const originalFindRev = ArticleRevision.findById;
      const originalEventCreate = VerificationEvent.create;
      const originalUserFind = User.findById;

      let eventCreated = false;
      Article.findById = () => ({
        populate: async () => mockArticle
      });
      ArticleRevision.findById = async () => mockRevision;
      User.findById = async () => ({ trustTier: TRUST_TIERS.NEW });
      VerificationEvent.create = async (data) => {
        eventCreated = true;
        assert.strictEqual(data.stage, "STAGE_0_STRUCTURAL");
        assert.strictEqual(data.status, "FAILED");
      };

      const outcome = await verificationService.runPipeline("art-test-s0");

      Article.findById = originalFindArt;
      ArticleRevision.findById = originalFindRev;
      VerificationEvent.create = originalEventCreate;
      User.findById = originalUserFind;

      assert.strictEqual(outcome.routedTo, ARTICLE_STATUSES.NEEDS_CHANGES);
      assert.strictEqual(mockArticle.status, ARTICLE_STATUSES.NEEDS_CHANGES);
      assert.strictEqual(eventCreated, true);
    });

    it("Oral source presence ALWAYS routes to MODERATOR_REVIEW regardless of trust tier (Part 12)", async () => {
      const mockArticle = {
        _id: "art-test-oral",
        currentRevisionId: "rev-test-oral",
        contributorId: WRITER_ID,
        categoryId: "cat-1",
        trustTierAtSubmission: TRUST_TIERS.TRUSTED, // Even for trusted author!
        status: ARTICLE_STATUSES.SUBMITTED,
        save: async function () { return this; }
      };

      const mockRevision = {
        _id: "rev-test-oral",
        title: "Wakhi Oral Folklore Traditions",
        contentHTML: "<p>Comprehensive documentation of Wakhi regional proverbs and oral poetry...</p>",
        sources: [
          { type: "web", title: "Wakhi Documentation", url: "https://example.com/wakhi" },
          { type: "oral", personName: "Ali Madad", role: "Village Historian", location: "Gojal" }
        ]
      };

      const originalFindArt = Article.findById;
      const originalFindRev = ArticleRevision.findById;
      const originalCatExists = Category.exists;
      const originalEventCreate = VerificationEvent.create;
      const originalUserFind = User.findById;

      Article.findById = () => ({ populate: async () => mockArticle });
      ArticleRevision.findById = async () => mockRevision;
      Category.exists = async () => true;
      User.findById = async () => ({ trustTier: TRUST_TIERS.TRUSTED });
      VerificationEvent.create = async () => ({});

      // Stub probeWebSource so web source passes
      const urlSafety = require("../services/urlSafetyService");
      const originalProbe = urlSafety.probeWebSource;
      urlSafety.probeWebSource = async () => ({ reachable: true, status: 200 });

      const outcome = await verificationService.runPipeline("art-test-oral");

      Article.findById = originalFindArt;
      ArticleRevision.findById = originalFindRev;
      Category.exists = originalCatExists;
      VerificationEvent.create = originalEventCreate;
      User.findById = originalUserFind;
      urlSafety.probeWebSource = originalProbe;

      assert.strictEqual(outcome.routedTo, ARTICLE_STATUSES.MODERATOR_REVIEW);
      assert.strictEqual(mockArticle.status, ARTICLE_STATUSES.MODERATOR_REVIEW);
      assert.ok(mockArticle.slaDeadline instanceof Date);
    });

    it("NEW writer with all passing web sources routes to MODERATOR_REVIEW", async () => {
      const mockArticle = {
        _id: "art-test-new",
        currentRevisionId: "rev-test-new",
        contributorId: WRITER_ID,
        categoryId: "cat-1",
        trustTierAtSubmission: TRUST_TIERS.NEW,
        status: ARTICLE_STATUSES.SUBMITTED,
        save: async function () { return this; }
      };

      const mockRevision = {
        _id: "rev-test-new",
        title: "K2 Expedition Timeline",
        contentHTML: "<p>Chronological records of alpine ascents of Mount Godwin-Austen...</p>",
        sources: [
          { type: "web", title: "Alpine Journal", url: "https://example.com/k2-1" },
          { type: "web", title: "Himalayan Database", url: "https://example.com/k2-2" }
        ]
      };

      const originalFindArt = Article.findById;
      const originalFindRev = ArticleRevision.findById;
      const originalCatExists = Category.exists;
      const originalEventCreate = VerificationEvent.create;
      const originalUserFind = User.findById;
      const urlSafety = require("../services/urlSafetyService");
      const originalProbe = urlSafety.probeWebSource;

      Article.findById = () => ({ populate: async () => mockArticle });
      ArticleRevision.findById = async () => mockRevision;
      Category.exists = async () => true;
      User.findById = async () => ({ trustTier: TRUST_TIERS.NEW });
      VerificationEvent.create = async () => ({});
      urlSafety.probeWebSource = async () => ({ reachable: true, status: 200 });

      const outcome = await verificationService.runPipeline("art-test-new");

      Article.findById = originalFindArt;
      ArticleRevision.findById = originalFindRev;
      Category.exists = originalCatExists;
      VerificationEvent.create = originalEventCreate;
      User.findById = originalUserFind;
      urlSafety.probeWebSource = originalProbe;

      assert.strictEqual(outcome.routedTo, ARTICLE_STATUSES.MODERATOR_REVIEW);
      assert.strictEqual(mockArticle.status, ARTICLE_STATUSES.MODERATOR_REVIEW);
      assert.ok(mockArticle.slaDeadline instanceof Date);
    });

    it("TRUSTED writer with all passing checks and SUPPORTED claims auto-publishes (Part 37)", async () => {
      const mockArticle = {
        _id: "art-test-trusted",
        currentRevisionId: "rev-test-trusted",
        contributorId: WRITER_ID,
        categoryId: "cat-1",
        trustTierAtSubmission: TRUST_TIERS.TRUSTED,
        status: ARTICLE_STATUSES.SUBMITTED,
        save: async function () { return this; }
      };

      const mockRevision = {
        _id: "rev-test-trusted",
        title: "Hunza Water Channels Irrigation",
        contentHTML: "<p>Ancient civil engineering and glacier runoff distribution systems...</p>",
        sources: [
          { type: "web", title: "Irrigation Survey", url: "https://example.com/hunza-1" },
          { type: "web", title: "Agricultural Archives", url: "https://example.com/hunza-2" }
        ]
      };

      const originalFindArt = Article.findById;
      const originalFindRev = ArticleRevision.findById;
      const originalCatExists = Category.exists;
      const originalEventCreate = VerificationEvent.create;
      const originalUserFind = User.findById;
      const originalClaimEval = claimSupportProvider.evaluate;
      const urlSafety = require("../services/urlSafetyService");
      const originalProbe = urlSafety.probeWebSource;
      const articleService = require("../modules/articles/article.service");
      const originalPublish = articleService.publishArticle;

      Article.findById = () => ({ populate: async () => mockArticle });
      ArticleRevision.findById = async () => mockRevision;
      Category.exists = async () => true;
      User.findById = async () => ({ trustTier: TRUST_TIERS.TRUSTED });
      VerificationEvent.create = async () => ({});
      urlSafety.probeWebSource = async () => ({ reachable: true, status: 200 });

      // Stage 2 explicitly returns SUPPORTED
      claimSupportProvider.evaluate = async () => ({
        outcome: "SUPPORTED",
        reason: "All claims verified against academic citations."
      });

      let publishedCalled = false;
      articleService.publishArticle = async (id, opts) => {
        publishedCalled = true;
        mockArticle.status = ARTICLE_STATUSES.PUBLISHED;
        return mockArticle;
      };

      const outcome = await verificationService.runPipeline("art-test-trusted");

      Article.findById = originalFindArt;
      ArticleRevision.findById = originalFindRev;
      Category.exists = originalCatExists;
      VerificationEvent.create = originalEventCreate;
      User.findById = originalUserFind;
      claimSupportProvider.evaluate = originalClaimEval;
      urlSafety.probeWebSource = originalProbe;
      articleService.publishArticle = originalPublish;

      assert.strictEqual(publishedCalled, true);
      assert.strictEqual(outcome.routedTo, ARTICLE_STATUSES.PUBLISHED);
      assert.strictEqual(mockArticle.status, ARTICLE_STATUSES.PUBLISHED);
    });

    it("unreachable URL routes article to NEEDS_CHANGES and flags verification state (Part 11)", async () => {
      const mockArticle = {
        _id: "art-test-unreachable",
        currentRevisionId: "rev-test-unreach",
        contributorId: WRITER_ID,
        categoryId: "cat-1",
        trustTierAtSubmission: TRUST_TIERS.TRUSTED,
        status: ARTICLE_STATUSES.SUBMITTED,
        save: async function () { return this; }
      };

      const mockRevision = {
        _id: "rev-test-unreach",
        title: "Baltit Fort Architectural Analysis",
        contentHTML: "<p>Comprehensive structural and architectural survey of Baltit Fort in Karimabad...</p>",
        sources: [
          { type: "web", title: "Valid Source", url: "https://example.com/fort-valid" },
          { type: "web", title: "Broken Source", url: "https://example.com/fort-broken" }
        ]
      };

      const originalFindArt = Article.findById;
      const originalFindRev = ArticleRevision.findById;
      const originalCatExists = Category.exists;
      const originalEventCreate = VerificationEvent.create;
      const originalUserFind = User.findById;
      const urlSafety = require("../services/urlSafetyService");
      const originalProbe = urlSafety.probeWebSource;

      Article.findById = () => ({ populate: async () => mockArticle });
      ArticleRevision.findById = async () => mockRevision;
      Category.exists = async () => true;
      User.findById = async () => ({ trustTier: TRUST_TIERS.TRUSTED });
      VerificationEvent.create = async () => ({});

      // Second source fails reachability
      urlSafety.probeWebSource = async (url) => {
        if (url.includes("broken")) {
          return { reachable: false, error: "HTTP 404 Not Found" };
        }
        return { reachable: true, status: 200 };
      };

      const outcome = await verificationService.runPipeline("art-test-unreachable");

      Article.findById = originalFindArt;
      ArticleRevision.findById = originalFindRev;
      Category.exists = originalCatExists;
      VerificationEvent.create = originalEventCreate;
      User.findById = originalUserFind;
      urlSafety.probeWebSource = originalProbe;

      assert.strictEqual(outcome.routedTo, ARTICLE_STATUSES.NEEDS_CHANGES);
      assert.strictEqual(mockArticle.status, ARTICLE_STATUSES.NEEDS_CHANGES);
      assert.strictEqual(mockArticle.verificationState, VERIFICATION_STATES.FLAGGED);
    });

    it("Stage 2 SKIPPED routes TRUSTED contributor to MODERATOR_REVIEW rather than auto-publishing (Part 13 & 15)", async () => {
      const mockArticle = {
        _id: "art-test-s2-skip",
        currentRevisionId: "rev-test-s2",
        contributorId: WRITER_ID,
        categoryId: "cat-1",
        trustTierAtSubmission: TRUST_TIERS.TRUSTED,
        status: ARTICLE_STATUSES.SUBMITTED,
        save: async function () { return this; }
      };

      const mockRevision = {
        _id: "rev-test-s2",
        title: "Glacial Surge Dynamics in Karakoram",
        contentHTML: "<p>Surge-type glaciers of the Karakoram range and hydrology impacts...</p>",
        sources: [
          { type: "web", title: "Glaciology Study 1", url: "https://example.com/glacier-1" },
          { type: "web", title: "Glaciology Study 2", url: "https://example.com/glacier-2" }
        ]
      };

      const originalFindArt = Article.findById;
      const originalFindRev = ArticleRevision.findById;
      const originalCatExists = Category.exists;
      const originalEventCreate = VerificationEvent.create;
      const originalUserFind = User.findById;
      const originalClaimEval = claimSupportProvider.evaluate;
      const urlSafety = require("../services/urlSafetyService");
      const originalProbe = urlSafety.probeWebSource;

      Article.findById = () => ({ populate: async () => mockArticle });
      ArticleRevision.findById = async () => mockRevision;
      Category.exists = async () => true;
      User.findById = async () => ({ trustTier: TRUST_TIERS.TRUSTED });
      VerificationEvent.create = async () => ({});
      urlSafety.probeWebSource = async () => ({ reachable: true, status: 200 });

      // Stage 2 returns SKIPPED (provider unavailable or disabled)
      claimSupportProvider.evaluate = async () => ({
        outcome: "SKIPPED",
        reason: "Provider unavailable - fallback to human moderation."
      });

      const outcome = await verificationService.runPipeline("art-test-s2-skip");

      Article.findById = originalFindArt;
      ArticleRevision.findById = originalFindRev;
      Category.exists = originalCatExists;
      VerificationEvent.create = originalEventCreate;
      User.findById = originalUserFind;
      claimSupportProvider.evaluate = originalClaimEval;
      urlSafety.probeWebSource = originalProbe;

      assert.strictEqual(outcome.routedTo, ARTICLE_STATUSES.MODERATOR_REVIEW);
      assert.strictEqual(mockArticle.status, ARTICLE_STATUSES.MODERATOR_REVIEW);
      assert.ok(mockArticle.slaDeadline instanceof Date);
    });
  });

  // ------------------------------------------------------------------
  // 4. Moderation Actions & Audit Events (Part 30–36)
  // ------------------------------------------------------------------
  describe("Moderation Actions & Audit History (Part 30–36)", () => {
    it("approve action publishes reviewed revision and creates ModerationEvent (Part 32)", async () => {
      const mockArticle = {
        _id: "art-mod-1",
        currentRevisionId: "rev-mod-1",
        contributorId: WRITER_ID,
        status: ARTICLE_STATUSES.MODERATOR_REVIEW,
        save: async function () { return this; }
      };

      const originalFindArt = Article.findById;
      const originalEventCreate = ModerationEvent.create;
      const originalUserFind = User.findById;
      const articleService = require("../modules/articles/article.service");
      const originalPublish = articleService.publishArticle;

      Article.findById = async () => mockArticle;
      let modEventCreated = false;
      ModerationEvent.create = async (data) => {
        modEventCreated = true;
        assert.strictEqual(data.action, "APPROVE");
        assert.strictEqual(data.newStatus, ARTICLE_STATUSES.PUBLISHED);
        assert.strictEqual(data.moderatorId, MODERATOR_ID);
      };

      User.findById = async () => ({
        trustTier: TRUST_TIERS.NEW,
        trustStats: { totalApprovals: 2 },
        save: async () => {}
      });

      articleService.publishArticle = async () => {
        mockArticle.status = ARTICLE_STATUSES.PUBLISHED;
        return mockArticle;
      };

      const res = await request(app)
        .post("/api/moderation/articles/art-mod-1/approve")
        .set("Authorization", `Bearer ${moderatorToken}`)
        .send({
          revisionId: "rev-mod-1",
          internalNote: "Verified source citations and cultural context."
        });

      Article.findById = originalFindArt;
      ModerationEvent.create = originalEventCreate;
      User.findById = originalUserFind;
      articleService.publishArticle = originalPublish;

      assert.strictEqual(res.status, 200);
      assert.strictEqual(modEventCreated, true);
    });

    it("approval prevents revision mismatch / approving outdated revision (Part 29)", async () => {
      const mockArticle = {
        _id: "art-mod-mismatch",
        currentRevisionId: "rev-mod-latest",
        status: ARTICLE_STATUSES.MODERATOR_REVIEW
      };

      const originalFindArt = Article.findById;
      Article.findById = async () => mockArticle;

      const res = await request(app)
        .post("/api/moderation/articles/art-mod-mismatch/approve")
        .set("Authorization", `Bearer ${moderatorToken}`)
        .send({
          revisionId: "rev-mod-outdated" // Mismatch!
        });

      Article.findById = originalFindArt;
      assert.strictEqual(res.status, 400);
      assert.ok(res.body.error.includes("Revision mismatch"));
    });

    it("request-changes persists structured feedback and moves article to NEEDS_CHANGES (Part 30 & 31)", async () => {
      const mockArticle = {
        _id: "art-mod-changes",
        currentRevisionId: "rev-mod-c1",
        status: ARTICLE_STATUSES.MODERATOR_REVIEW,
        slaDeadline: new Date(),
        save: async function () { return this; }
      };

      const originalFindArt = Article.findById;
      const originalEventCreate = ModerationEvent.create;

      Article.findById = async () => mockArticle;
      let recordedFeedback = null;
      ModerationEvent.create = async (data) => {
        recordedFeedback = data.structuredFeedback;
      };

      const res = await request(app)
        .post("/api/moderation/articles/art-mod-changes/request-changes")
        .set("Authorization", `Bearer ${moderatorToken}`)
        .send({
          structuredFeedback: [
            {
              section: "Early History",
              issue: "Claim about 8th century construction lacks historical citation.",
              suggestion: "Add reference to British colonial gazetteer or archeological survey."
            }
          ],
          internalNote: "Needs stronger historical documentation."
        });

      Article.findById = originalFindArt;
      ModerationEvent.create = originalEventCreate;

      assert.strictEqual(res.status, 200);
      assert.strictEqual(mockArticle.status, ARTICLE_STATUSES.NEEDS_CHANGES);
      assert.strictEqual(mockArticle.slaDeadline, null); // SLA cleared
      assert.strictEqual(recordedFeedback.length, 1);
      assert.strictEqual(recordedFeedback[0].section, "Early History");
    });

    it("rejection requires explicit reason and updates contributor stats (Part 33)", async () => {
      const mockArticle = {
        _id: "art-mod-reject",
        currentRevisionId: "rev-mod-r1",
        contributorId: WRITER_ID,
        status: ARTICLE_STATUSES.MODERATOR_REVIEW,
        save: async function () { return this; }
      };

      const mockContributor = {
        _id: WRITER_ID,
        trustStats: { totalRejections: 0 },
        save: async function () { return this; }
      };

      const originalFindArt = Article.findById;
      const originalEventCreate = ModerationEvent.create;
      const originalUserFind = User.findById;

      Article.findById = async () => mockArticle;
      ModerationEvent.create = async () => ({});
      User.findById = async () => mockContributor;

      // Missing reason -> fails with 400
      const badRes = await request(app)
        .post("/api/moderation/articles/art-mod-reject/reject")
        .set("Authorization", `Bearer ${moderatorToken}`)
        .send({ reason: "" });

      assert.strictEqual(badRes.status, 400);

      // Valid reason -> succeeds
      const goodRes = await request(app)
        .post("/api/moderation/articles/art-mod-reject/reject")
        .set("Authorization", `Bearer ${moderatorToken}`)
        .send({
          reason: "Fabricated promotional content not aligned with regional reference standards."
        });

      Article.findById = originalFindArt;
      ModerationEvent.create = originalEventCreate;
      User.findById = originalUserFind;

      assert.strictEqual(goodRes.status, 200);
      assert.strictEqual(mockArticle.status, ARTICLE_STATUSES.REJECTED);
      assert.strictEqual(mockContributor.trustStats.totalRejections, 1);
    });

    it("reaching 5 clean approvals upgrades contributor to TRUSTED and creates TrustEvent (Part 35 & 36)", async () => {
      const mockArticle = {
        _id: "art-mod-progression",
        currentRevisionId: "rev-mod-p1",
        contributorId: WRITER_ID,
        status: ARTICLE_STATUSES.MODERATOR_REVIEW,
        save: async function () { return this; }
      };

      const mockContributor = {
        _id: WRITER_ID,
        trustTier: TRUST_TIERS.NEW,
        trustStats: { totalApprovals: 4, totalRejections: 0, recentRejectionAt: null },
        save: async function () { return this; }
      };

      const originalFindArt = Article.findById;
      const originalModEvent = ModerationEvent.create;
      const originalTrustEvent = TrustEvent.create;
      const originalUserFind = User.findById;
      const articleService = require("../modules/articles/article.service");
      const originalPublish = articleService.publishArticle;

      Article.findById = async () => mockArticle;
      ModerationEvent.create = async () => ({});
      User.findById = async () => mockContributor;
      articleService.publishArticle = async () => mockArticle;

      let trustUpgradeLogged = false;
      TrustEvent.create = async (data) => {
        trustUpgradeLogged = true;
        assert.strictEqual(data.eventType, "UPGRADE");
        assert.strictEqual(data.previousTier, TRUST_TIERS.NEW);
        assert.strictEqual(data.newTier, TRUST_TIERS.TRUSTED);
      };

      const res = await request(app)
        .post("/api/moderation/articles/art-mod-progression/approve")
        .set("Authorization", `Bearer ${moderatorToken}`)
        .send({ revisionId: "rev-mod-p1" });

      Article.findById = originalFindArt;
      ModerationEvent.create = originalModEvent;
      TrustEvent.create = originalTrustEvent;
      User.findById = originalUserFind;
      articleService.publishArticle = originalPublish;

      assert.strictEqual(res.status, 200);
      assert.strictEqual(mockContributor.trustStats.totalApprovals, 5);
      assert.strictEqual(mockContributor.trustTier, TRUST_TIERS.TRUSTED);
      assert.strictEqual(trustUpgradeLogged, true);
    });

    it("moderator can claim an unassigned article in queue (Part 22)", async () => {
      const mockArticle = {
        _id: "art-mod-claim",
        moderatorId: null,
        status: ARTICLE_STATUSES.MODERATOR_REVIEW,
        save: async function () { return this; }
      };

      const originalFindArt = Article.findById;
      const originalModEvent = ModerationEvent.create;

      Article.findById = async () => mockArticle;
      let claimEventLogged = false;
      ModerationEvent.create = async (data) => {
        claimEventLogged = true;
        assert.strictEqual(data.action, "ASSIGN");
        assert.strictEqual(data.moderatorId, MODERATOR_ID);
      };

      const res = await request(app)
        .post("/api/moderation/articles/art-mod-claim/claim")
        .set("Authorization", `Bearer ${moderatorToken}`);

      Article.findById = originalFindArt;
      ModerationEvent.create = originalModEvent;

      assert.strictEqual(res.status, 200);
      assert.strictEqual(mockArticle.moderatorId, MODERATOR_ID);
      assert.strictEqual(claimEventLogged, true);
    });

    it("SLA threshold calculations correctly categorize NORMAL, APPROACHING, and OVERDUE (Part 23 & 24)", () => {
      const { computeSla } = require("../routes/moderation");

      const now = Date.now();
      // Case 1: 10 hours remaining (>4h) -> NORMAL
      const normalArticle = { slaDeadline: new Date(now + 10 * 3600 * 1000) };
      const resNormal = computeSla(normalArticle);
      assert.strictEqual(resNormal.slaStatus, "NORMAL");
      assert.ok(resNormal.remainingHours > 4);

      // Case 2: 2 hours remaining (<=4h and >0) -> APPROACHING
      const approachingArticle = { slaDeadline: new Date(now + 2 * 3600 * 1000) };
      const resApproaching = computeSla(approachingArticle);
      assert.strictEqual(resApproaching.slaStatus, "APPROACHING");
      assert.ok(resApproaching.remainingHours <= 4 && resApproaching.remainingHours > 0);

      // Case 3: past deadline (<=0h) -> OVERDUE
      const overdueArticle = { slaDeadline: new Date(now - 1 * 3600 * 1000) };
      const resOverdue = computeSla(overdueArticle);
      assert.strictEqual(resOverdue.slaStatus, "OVERDUE");
      assert.ok(resOverdue.remainingHours <= 0);
    });
  });
});

