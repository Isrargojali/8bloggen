// server/routes/moderation.js

const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const authMiddleware = require("../middleware/authMiddleware");
const { requirePlatformRole } = require("../middleware/roleMiddleware");

const Article = require("../models/Article");
const ArticleRevision = require("../models/ArticleRevision");
const User = require("../models/User");
const Category = require("../models/Category");
const VerificationEvent = require("../models/VerificationEvent");
const ModerationEvent = require("../models/ModerationEvent");
const TrustEvent = require("../models/TrustEvent");

const articleService = require("../modules/articles/article.service");
const { ARTICLE_STATUSES } = require("../domain/articleStatus");
const { TRUST_TIERS, TRUST_POLICY } = require("../domain/trustTiers");
const { parsePagination } = require("../utils/pagination");

// Helper to compute SLA remaining time and threshold
function computeSla(article) {
  if (!article.slaDeadline) {
    return { deadline: null, remainingHours: null, slaStatus: "NORMAL" };
  }

  const now = Date.now();
  const deadlineMs = new Date(article.slaDeadline).getTime();
  const diffMs = deadlineMs - now;
  const remainingHours = Number((diffMs / (1000 * 60 * 60)).toFixed(1));

  let slaStatus = "NORMAL";
  if (remainingHours <= 0) {
    slaStatus = "OVERDUE";
  } else if (remainingHours <= 4) {
    slaStatus = "APPROACHING";
  }

  return {
    deadline: article.slaDeadline,
    remainingHours,
    slaStatus
  };
}

// Reviewable statuses for moderator / admin actions
const REVIEWABLE_STATUSES = [
  ARTICLE_STATUSES.MODERATOR_REVIEW,
  ARTICLE_STATUSES.SUBMITTED,
  ARTICLE_STATUSES.AUTOMATED_CHECK,
  ARTICLE_STATUSES.NEEDS_CHANGES
];

// All moderation routes require authenticated moderator or admin
router.use(authMiddleware);
router.use(requirePlatformRole("moderator", "admin"));

/**
 * GET /api/moderation/queue
 * Returns paginated review articles sorted by oldest first.
 * Supports filtering by status (PENDING, NEEDS_CHANGES, SUBMITTED, PUBLISHED, ALL).
 */
router.get("/queue", async (req, res) => {
  try {
    const { page, pageSize, skip } = parsePagination(req.query, { defaultPageSize: 20, maxPageSize: 50 });

    let query = {};
    const statusParam = req.query.status ? String(req.query.status).trim().toUpperCase() : "";

    if (statusParam === "ALL") {
      query.status = {
        $in: [
          ARTICLE_STATUSES.MODERATOR_REVIEW,
          ARTICLE_STATUSES.SUBMITTED,
          ARTICLE_STATUSES.AUTOMATED_CHECK,
          ARTICLE_STATUSES.NEEDS_CHANGES,
          ARTICLE_STATUSES.PUBLISHED,
          ARTICLE_STATUSES.REJECTED
        ]
      };
    } else if (statusParam === "NEEDS_CHANGES") {
      query.status = ARTICLE_STATUSES.NEEDS_CHANGES;
    } else if (statusParam === "SUBMITTED") {
      query.status = { $in: [ARTICLE_STATUSES.SUBMITTED, ARTICLE_STATUSES.AUTOMATED_CHECK] };
    } else if (statusParam === "PUBLISHED") {
      query.status = ARTICLE_STATUSES.PUBLISHED;
    } else if (statusParam === "REJECTED") {
      query.status = ARTICLE_STATUSES.REJECTED;
    } else if (statusParam === "MODERATOR_REVIEW") {
      query.status = ARTICLE_STATUSES.MODERATOR_REVIEW;
    } else {
      // Default (PENDING): show all articles awaiting moderator review or verification check
      query.status = {
        $in: [
          ARTICLE_STATUSES.MODERATOR_REVIEW,
          ARTICLE_STATUSES.SUBMITTED,
          ARTICLE_STATUSES.AUTOMATED_CHECK
        ]
      };
    }

    if (req.query.category) {
      const categoryParam = String(req.query.category).trim();
      const orConditions = [{ key: categoryParam }, { slug: categoryParam }];
      if (mongoose.isValidObjectId(categoryParam)) {
        orConditions.push({ _id: categoryParam });
      }
      const cat = await Category.findOne({ $or: orConditions });
      if (cat) {
        query.categoryId = cat._id;
      }
    }

    const [articles, total, pendingCount, needsChangesCount, publishedCount, allCount] = await Promise.all([
      Article.find(query)
        .sort({ createdAt: 1 }) // Oldest first by default (FIFO)
        .skip(skip)
        .limit(pageSize)
        .populate("categoryId", "name slug key")
        .populate("contributorId", "name email trustTier")
        .populate("currentRevisionId", "title revisionNumber sources createdAt")
        .populate("moderatorId", "name email"),
      Article.countDocuments(query),
      Article.countDocuments({
        status: {
          $in: [
            ARTICLE_STATUSES.MODERATOR_REVIEW,
            ARTICLE_STATUSES.SUBMITTED,
            ARTICLE_STATUSES.AUTOMATED_CHECK
          ]
        }
      }),
      Article.countDocuments({ status: ARTICLE_STATUSES.NEEDS_CHANGES }),
      Article.countDocuments({ status: ARTICLE_STATUSES.PUBLISHED }),
      Article.countDocuments({
        status: {
          $in: [
            ARTICLE_STATUSES.MODERATOR_REVIEW,
            ARTICLE_STATUSES.SUBMITTED,
            ARTICLE_STATUSES.AUTOMATED_CHECK,
            ARTICLE_STATUSES.NEEDS_CHANGES,
            ARTICLE_STATUSES.PUBLISHED,
            ARTICLE_STATUSES.REJECTED
          ]
        }
      })
    ]);

    const formatted = articles.map((art) => {
      const rev = art.currentRevisionId || {};
      const sources = rev.sources || [];
      const hasOralSources = sources.some((s) => s.type === "oral");
      const sla = computeSla(art);

      return {
        _id: art._id,
        slug: art.slug,
        status: art.status,
        title: rev.title || art.slug,
        category: art.categoryId,
        revisionNumber: rev.revisionNumber || 1,
        sourceCount: sources.length,
        hasOralSources,
        contributor: {
          _id: art.contributorId?._id,
          name: art.contributorId?.name || "Unknown Contributor",
          email: art.contributorId?.email || "",
          trustTier: art.contributorId?.trustTier || art.trustTierAtSubmission || "NEW"
        },
        moderator: art.moderatorId
          ? { _id: art.moderatorId._id, name: art.moderatorId.name }
          : null,
        sla,
        submittedAt: rev.createdAt || art.createdAt,
        createdAt: art.createdAt
      };
    });

    res.json({
      queue: formatted,
      counts: {
        pending: pendingCount,
        needsChanges: needsChangesCount,
        published: publishedCount,
        all: allCount
      },
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize) || 1
      }
    });
  } catch (err) {
    console.error("Failed to fetch moderation queue:", err);
    res.status(500).json({ error: "Failed to retrieve moderation queue." });
  }
});

/**
 * GET /api/moderation/articles/:id
 * Retrieve full article review packet including revision, contributor trust stats,
 * verification events, and moderation history.
 */
router.get("/articles/:id", async (req, res) => {
  try {
    const article = await Article.findById(req.params.id)
      .populate("categoryId", "name slug key description")
      .populate("moderatorId", "name email");

    if (!article) {
      return res.status(404).json({ error: "Article not found." });
    }

    const [currentRevision, contributor, verificationEvents, moderationEvents] = await Promise.all([
      ArticleRevision.findById(article.currentRevisionId),
      User.findById(article.contributorId).select("name email trustTier trustStats createdAt"),
      VerificationEvent.find({ articleId: article._id }).sort({ createdAt: -1 }),
      ModerationEvent.find({ articleId: article._id })
        .sort({ createdAt: -1 })
        .populate("moderatorId", "name email")
    ]);

    const sla = computeSla(article);
    const sources = currentRevision?.sources || [];
    const hasOralSources = sources.some((s) => s.type === "oral");

    res.json({
      article,
      currentRevision,
      revision: currentRevision,
      sources,
      hasOralSources,
      category: article.categoryId,
      moderator: article.moderatorId,
      contributor,
      verificationEvents,
      moderationEvents,
      sla
    });
  } catch (err) {
    console.error("Failed to load article review packet:", err);
    res.status(500).json({ error: "Failed to load article for moderation." });
  }
});

/**
 * POST /api/moderation/articles/:id/claim
 * Assign current moderator to the article.
 */
router.post("/articles/:id/claim", async (req, res) => {
  try {
    const article = await Article.findById(req.params.id);
    if (!article) return res.status(404).json({ error: "Article not found." });

    article.moderatorId = req.user.id;
    await article.save();

    await ModerationEvent.create({
      articleId: article._id,
      revisionId: article.currentRevisionId,
      moderatorId: req.user.id,
      action: "ASSIGN",
      previousStatus: article.status,
      newStatus: article.status,
      internalNote: `Moderator ${req.user.email} claimed article.`
    });

    res.json({ message: "Article claimed successfully.", article });
  } catch (err) {
    console.error("Failed to claim article:", err);
    res.status(500).json({ error: "Failed to claim article." });
  }
});

/**
 * POST /api/moderation/articles/:id/approve
 * Approve and publish the reviewed revision, updating trust stats & progression.
 */
router.post("/articles/:id/approve", async (req, res) => {
  try {
    const { revisionId, internalNote = "" } = req.body;
    const article = await Article.findById(req.params.id);

    if (!article) {
      return res.status(404).json({ error: "Article not found." });
    }

    // Verify current status
    if (!REVIEWABLE_STATUSES.includes(article.status)) {
      return res.status(400).json({
        error: `Cannot approve article with status '${article.status}'. Must be in a reviewable state.`
      });
    }

    // Part 29: Prevent approving an outdated revision
    if (revisionId && article.currentRevisionId && revisionId !== article.currentRevisionId.toString()) {
      return res.status(400).json({
        error: "Revision mismatch. You must review and approve the latest submitted revision."
      });
    }

    const previousStatus = article.status;

    // Atomically publish via domain service (Part 16)
    let publishedArticle;
    try {
      publishedArticle = await articleService.publishArticle(article._id, {
        moderatorId: req.user.id,
        revisionId: article.currentRevisionId,
        reason: "MODERATOR_APPROVAL"
      });
    } catch (publishErr) {
      if (publishErr.code === "PLAN_ARTICLE_LIMIT_REACHED") {
        // Record immutable ModerationEvent holding publication without rejection (Part 12, 13, 41)
        await ModerationEvent.create({
          articleId: article._id,
          revisionId: article.currentRevisionId,
          moderatorId: req.user.id,
          action: "APPROVE_PENDING_CAPACITY",
          previousStatus,
          newStatus: article.status,
          internalNote: `Editorial review approved by ${req.user.email}. Publication held: contributor plan limit reached (${publishErr.message})`
        });

        // Update contributor trust statistics for editorial success
        const contributor = await User.findById(article.contributorId);
        if (contributor) {
          contributor.trustStats = contributor.trustStats || { totalApprovals: 0, totalRejections: 0 };
          contributor.trustStats.totalApprovals = (contributor.trustStats.totalApprovals || 0) + 1;
          await contributor.save();
        }

        return res.status(200).json({
          message: "Article editorially approved. Publication is held pending plan capacity.",
          editorialDecision: "APPROVED",
          publicationEligibility: {
            allowed: false,
            reason: "PLAN_ARTICLE_LIMIT"
          },
          article
        });
      }
      throw publishErr;
    }

    // Record immutable ModerationEvent (Part 6 & 32)
    await ModerationEvent.create({
      articleId: article._id,
      revisionId: article.currentRevisionId,
      moderatorId: req.user.id,
      action: "APPROVE",
      previousStatus,
      newStatus: ARTICLE_STATUSES.PUBLISHED,
      internalNote: internalNote.trim()
    });

    // Update contributor trust statistics and check progression (Part 35 & 36)
    const contributor = await User.findById(article.contributorId);
    if (contributor) {
      contributor.trustStats = contributor.trustStats || { totalApprovals: 0, totalRejections: 0 };
      contributor.trustStats.totalApprovals = (contributor.trustStats.totalApprovals || 0) + 1;

      // Check auto-promotion threshold (default: 5 clean approvals)
      if (
        contributor.trustTier === TRUST_TIERS.NEW &&
        contributor.trustStats.totalApprovals >= TRUST_POLICY.APPROVALS_REQUIRED_FOR_UPGRADE
      ) {
        // Verify recent rejection rule
        const hasRecentRejection =
          contributor.trustStats.recentRejectionAt &&
          Date.now() - new Date(contributor.trustStats.recentRejectionAt).getTime() <
            TRUST_POLICY.MAX_DAYS_RECENT_REJECTION_BLOCK * 24 * 60 * 60 * 1000;

        if (!hasRecentRejection) {
          contributor.trustTier = TRUST_TIERS.TRUSTED;

          // Immutable TrustEvent record
          await TrustEvent.create({
            userId: contributor._id,
            articleId: article._id,
            eventType: "UPGRADE",
            previousTier: TRUST_TIERS.NEW,
            newTier: TRUST_TIERS.TRUSTED,
            moderatorId: req.user.id,
            reason: `${contributor.trustStats.totalApprovals} clean moderator approvals reached.`
          });
        }
      }

      await contributor.save();
    }

    res.json({
      message: "Article approved and published successfully.",
      article: publishedArticle
    });
  } catch (err) {
    console.error("Failed to approve article:", err);
    res.status(500).json({ error: err.message || "Failed to approve article." });
  }
});

/**
 * POST /api/moderation/articles/:id/request-changes
 * Send structured change requests back to the contributor (Part 30 & 31).
 */
router.post("/articles/:id/request-changes", async (req, res) => {
  try {
    const { structuredFeedback = [], internalNote = "" } = req.body;
    const article = await Article.findById(req.params.id);

    if (!article) {
      return res.status(404).json({ error: "Article not found." });
    }

    if (!REVIEWABLE_STATUSES.includes(article.status)) {
      return res.status(400).json({
        error: `Cannot request changes on article with status '${article.status}'.`
      });
    }

    if (!Array.isArray(structuredFeedback) || structuredFeedback.length === 0) {
      return res.status(400).json({
        error: "At least one structured feedback item (section, issue, suggestion) is required."
      });
    }

    for (const item of structuredFeedback) {
      if (!item.section || !item.issue || !item.suggestion) {
        return res.status(400).json({
          error: "Each feedback item must contain section, issue, and suggestion fields."
        });
      }
    }

    const previousStatus = article.status;
    article.status = ARTICLE_STATUSES.NEEDS_CHANGES;
    article.slaDeadline = null; // Clear SLA
    await article.save();

    await ModerationEvent.create({
      articleId: article._id,
      revisionId: article.currentRevisionId,
      moderatorId: req.user.id,
      action: "REQUEST_CHANGES",
      previousStatus,
      newStatus: ARTICLE_STATUSES.NEEDS_CHANGES,
      structuredFeedback,
      internalNote: internalNote.trim()
    });

    res.json({
      message: "Change request submitted successfully.",
      article
    });
  } catch (err) {
    console.error("Failed to request changes:", err);
    res.status(500).json({ error: err.message || "Failed to request changes." });
  }
});

/**
 * POST /api/moderation/articles/:id/reject
 * Reject submitted article with required audit reason (Part 33).
 */
router.post("/articles/:id/reject", async (req, res) => {
  try {
    const { reason, internalNote = "" } = req.body;
    const article = await Article.findById(req.params.id);

    if (!article) {
      return res.status(404).json({ error: "Article not found." });
    }

    if (!REVIEWABLE_STATUSES.includes(article.status)) {
      return res.status(400).json({
        error: `Cannot reject article with status '${article.status}'.`
      });
    }

    if (!reason || !reason.trim()) {
      return res.status(400).json({
        error: "A clear rejection reason is required."
      });
    }

    const previousStatus = article.status;
    article.status = ARTICLE_STATUSES.REJECTED;
    article.slaDeadline = null;
    await article.save();

    await ModerationEvent.create({
      articleId: article._id,
      revisionId: article.currentRevisionId,
      moderatorId: req.user.id,
      action: "REJECT",
      previousStatus,
      newStatus: ARTICLE_STATUSES.REJECTED,
      internalNote: `Reason: ${reason.trim()} ${internalNote ? "| Note: " + internalNote.trim() : ""}`
    });

    // Update contributor stats
    const contributor = await User.findById(article.contributorId);
    if (contributor) {
      contributor.trustStats = contributor.trustStats || { totalApprovals: 0, totalRejections: 0 };
      contributor.trustStats.totalRejections = (contributor.trustStats.totalRejections || 0) + 1;
      contributor.trustStats.recentRejectionAt = new Date();
      await contributor.save();
    }

    res.json({
      message: "Article rejected.",
      article
    });
  } catch (err) {
    console.error("Failed to reject article:", err);
    res.status(500).json({ error: err.message || "Failed to reject article." });
  }
});

/**
 * GET /api/moderation/events
 * Returns immutable moderation audit event logs.
 */
router.get("/events", async (req, res) => {
  try {
    const { page, pageSize, skip } = parsePagination(req.query, { defaultPageSize: 20, maxPageSize: 50 });

    const [events, total] = await Promise.all([
      ModerationEvent.find({})
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .populate("moderatorId", "name email")
        .populate("articleId", "slug"),
      ModerationEvent.countDocuments({})
    ]);

    res.json({
      events,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize) || 1
      }
    });
  } catch (err) {
    console.error("Failed to load moderation events:", err);
    res.status(500).json({ error: "Failed to load audit events." });
  }
});

router.computeSla = computeSla;
module.exports = router;

