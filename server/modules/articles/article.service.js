// server/modules/articles/article.service.js

const articleRepository = require("./article.repository");
const { ARTICLE_STATUSES } = require("../../domain/articleStatus");
const { VERIFICATION_STATES } = require("../../domain/verificationStates");
const { BYLINE_TYPES } = require("../../domain/bylineTypes");
const { generateUniqueSlug } = require("../../services/slugService");
const { validateArticleSources } = require("../../services/sourceValidationService");
const { sanitizeArticleHTML } = require("../../utils/htmlSanitizer");
const { isPlatformAdmin } = require("../../utils/authUtils");
const Category = require("../../models/Category");

class ArticleService {
  /**
   * Create an initial article draft with Revision #1
   */
  async createDraft(user, data) {
    if (!data.title || !data.title.trim()) {
      const err = new Error("Article title is required.");
      err.statusCode = 400;
      throw err;
    }

    if (!data.contentHTML || !data.contentHTML.trim()) {
      const err = new Error("Article content is required.");
      err.statusCode = 400;
      throw err;
    }

    if (!data.categoryId) {
      const err = new Error("Category ID is required.");
      err.statusCode = 400;
      throw err;
    }

    // Verify category exists
    const categoryExists = await Category.exists({ _id: data.categoryId });
    if (!categoryExists) {
      const err = new Error("Referenced category does not exist.");
      err.statusCode = 400;
      throw err;
    }

    // Validate sources if supplied (drafts do not enforce minCount=2)
    if (data.sources && Array.isArray(data.sources) && data.sources.length > 0) {
      const sourceCheck = validateArticleSources(data.sources, { requireMinimum: false });
      if (!sourceCheck.valid) {
        const err = new Error("Invalid source records in submission.");
        err.statusCode = 400;
        err.details = sourceCheck.errors;
        throw err;
      }
    }

    let orgId = null;
    let bylineType = BYLINE_TYPES.CONTRIBUTOR;
    let bylineId = user.id || user._id;
    let bylineModel = "User";

    // Organization publishing check (Part 19-22)
    if (data.organizationId || data.publicBylineType === BYLINE_TYPES.ORGANIZATION) {
      const targetOrgId = data.organizationId;
      if (!targetOrgId) {
        const err = new Error("Organization ID is required when publishing under an organization byline.");
        err.statusCode = 400;
        throw err;
      }

      const Organization = require("../../models/Organization");
      const OrganizationMembership = require("../../models/OrganizationMembership");

      const org = await Organization.findById(targetOrgId);
      if (!org) {
        const err = new Error("Referenced organization does not exist.");
        err.statusCode = 404;
        throw err;
      }

      if (org.status === "SUSPENDED") {
        const err = new Error("This organization is suspended. Publishing and draft creation are locked.");
        err.statusCode = 403;
        throw err;
      }

      const membership = await OrganizationMembership.findOne({
        organizationId: org._id,
        userId: user.id || user._id,
        status: "ACTIVE"
      });

      if (!membership) {
        const err = new Error("Access denied. You do not hold an active membership in this organization.");
        err.statusCode = 403;
        throw err;
      }

      orgId = org._id;
      bylineType = BYLINE_TYPES.ORGANIZATION;
      bylineId = org._id;
      bylineModel = "Organization";
    }

    // Generate unique slug
    const slug = await generateUniqueSlug(data.title, (s) => articleRepository.slugExists(s));

    // 1. Create Article record
    const article = await articleRepository.createArticle({
      slug,
      categoryId: data.categoryId,
      status: ARTICLE_STATUSES.DRAFT,
      contributorId: user.id || user._id, // Strictly server-authoritative human writer
      publicBylineType: bylineType,
      publicBylineId: bylineId,
      publicBylineModel: bylineModel,
      organizationId: orgId,
      tags: Array.isArray(data.tags) ? data.tags : typeof data.tags === "string" ? data.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
      coverMediaId: data.coverMediaId ? data.coverMediaId.toString().trim() : "",
      seo: data.seo || {}
    });

    // 2. Create Revision 1
    const revision = await articleRepository.createRevision({
      articleId: article._id,
      revisionNumber: 1,
      title: data.title.trim(),
      summary: data.summary ? data.summary.trim() : "",
      contentHTML: sanitizeArticleHTML(data.contentHTML),
      sources: data.sources || [],
      contributorId: user.id || user._id,
      changeNote: data.changeNote || "Initial draft"
    });

    // 3. Link current revision pointer
    article.currentRevisionId = revision._id;
    await article.save();

    return { article, revision };
  }

  /**
   * Get draft by ID with strict ownership/membership validation
   */
  async getDraftById(user, articleId) {
    const article = await articleRepository.findArticleById(articleId);
    if (!article) {
      const err = new Error("Article not found.");
      err.statusCode = 404;
      throw err;
    }

    const currentUserId = (user.id || user._id).toString();
    const isAuthor = article.contributorId.toString() === currentUserId;
    const isAdmin = isPlatformAdmin(user);
    let hasOrgAccess = false;

    if (article.organizationId) {
      try {
        const OrganizationMembership = require("../../models/OrganizationMembership");
        const membership = await OrganizationMembership.findOne({
          organizationId: article.organizationId,
          userId: currentUserId,
          status: "ACTIVE"
        });
        if (membership) {
          if (membership.role === "EDITOR" || membership.role === "OWNER" || isAuthor) {
            hasOrgAccess = true;
          }
        }
      } catch {
        // Safe fallback
      }
    }

    if (!isAuthor && !isAdmin && !hasOrgAccess) {
      const err = new Error("Access denied. You do not have permission to view this draft.");
      err.statusCode = 403;
      throw err;
    }

    const currentRevision = article.currentRevisionId
      ? await articleRepository.findRevisionById(article.currentRevisionId)
      : null;

    let latestModeration = null;
    if (
      article.status === ARTICLE_STATUSES.NEEDS_CHANGES ||
      article.status === ARTICLE_STATUSES.REJECTED ||
      article.status === ARTICLE_STATUSES.MODERATOR_REVIEW
    ) {
      try {
        const ModerationEvent = require("../../models/ModerationEvent");
        latestModeration = await ModerationEvent.findOne({ articleId: article._id })
          .sort({ createdAt: -1 })
          .select("action structuredFeedback internalNote reason createdAt");
      } catch {
        // Safe fallback if model not connected
      }
    }

    return { article, currentRevision, latestModeration };
  }

  /**
   * Update draft metadata and/or content
   */
  async updateDraft(user, articleId, data) {
    const article = await articleRepository.findArticleById(articleId);
    if (!article) {
      const err = new Error("Article not found.");
      err.statusCode = 404;
      throw err;
    }

    const currentUserId = (user.id || user._id).toString();
    const isAuthor = article.contributorId.toString() === currentUserId;
    const isAdmin = isPlatformAdmin(user);
    let canEditOrgDraft = false;

    if (article.organizationId) {
      const Organization = require("../../models/Organization");
      const org = await Organization.findById(article.organizationId);
      if (org && org.status === "SUSPENDED") {
        const err = new Error("This organization is suspended. Publishing and editing are locked.");
        err.statusCode = 403;
        throw err;
      }

      const OrganizationMembership = require("../../models/OrganizationMembership");
      const membership = await OrganizationMembership.findOne({
        organizationId: article.organizationId,
        userId: currentUserId,
        status: "ACTIVE"
      });

      if (membership) {
        if (membership.role === "EDITOR" || membership.role === "OWNER" || isAuthor) {
          canEditOrgDraft = true;
        }
      }
    }

    if (!isAuthor && !isAdmin && !canEditOrgDraft) {
      const err = new Error("Access denied. You cannot edit another user's draft.");
      err.statusCode = 403;
      throw err;
    }

    // Prevent direct edits to published articles
    if (article.status === ARTICLE_STATUSES.PUBLISHED) {
      const err = new Error("Published articles cannot be directly edited as drafts.");
      err.statusCode = 400;
      throw err;
    }

    // Option B: If currently SUBMITTED, editing it returns it to DRAFT
    if (article.status === ARTICLE_STATUSES.SUBMITTED) {
      article.status = ARTICLE_STATUSES.DRAFT;
    }

    // Validate category if updating
    if (data.categoryId && data.categoryId !== article.categoryId.toString()) {
      const categoryExists = await Category.exists({ _id: data.categoryId });
      if (!categoryExists) {
        const err = new Error("Referenced category does not exist.");
        err.statusCode = 400;
        throw err;
      }
      article.categoryId = data.categoryId;
    }

    if (data.tags) {
      article.tags = Array.isArray(data.tags)
        ? data.tags
        : typeof data.tags === "string"
        ? data.tags.split(",").map((t) => t.trim()).filter(Boolean)
        : [];
    }

    if (data.coverMediaId !== undefined) {
      article.coverMediaId = data.coverMediaId ? data.coverMediaId.toString().trim() : "";
    }

    if (data.seo) {
      article.seo = { ...article.seo, ...data.seo };
    }

    await article.save();

    // If revision content is included and current revision exists, update revision
    let currentRevision = null;
    if (article.currentRevisionId) {
      currentRevision = await articleRepository.findRevisionById(article.currentRevisionId);
      if (currentRevision) {
        if (data.title) currentRevision.title = data.title.trim();
        if (data.summary !== undefined) currentRevision.summary = data.summary.trim();
        if (data.contentHTML) currentRevision.contentHTML = sanitizeArticleHTML(data.contentHTML);
        if (data.sources) {
          const sourceCheck = validateArticleSources(data.sources, { requireMinimum: false });
          if (!sourceCheck.valid) {
            const err = new Error("Invalid source records in update.");
            err.statusCode = 400;
            err.details = sourceCheck.errors;
            throw err;
          }
          currentRevision.sources = data.sources;
        }
        await currentRevision.save();
      }
    }

    return { article, currentRevision };
  }

  /**
   * Create a subsequent revision for an article
   */
  async createRevision(user, articleId, data) {
    const article = await articleRepository.findArticleById(articleId);
    if (!article) {
      const err = new Error("Article not found.");
      err.statusCode = 404;
      throw err;
    }

    const currentUserId = (user.id || user._id).toString();
    const isAuthor = article.contributorId.toString() === currentUserId;
    const isAdmin = isPlatformAdmin(user);
    let canEditOrgDraft = false;

    if (article.organizationId) {
      const Organization = require("../../models/Organization");
      const org = await Organization.findById(article.organizationId);
      if (org && org.status === "SUSPENDED") {
        const err = new Error("This organization is suspended. Publishing and editing are locked.");
        err.statusCode = 403;
        throw err;
      }

      const OrganizationMembership = require("../../models/OrganizationMembership");
      const membership = await OrganizationMembership.findOne({
        organizationId: article.organizationId,
        userId: currentUserId,
        status: "ACTIVE"
      });

      if (membership) {
        if (membership.role === "EDITOR" || membership.role === "OWNER" || isAuthor) {
          canEditOrgDraft = true;
        }
      }
    }

    if (!isAuthor && !isAdmin && !canEditOrgDraft) {
      const err = new Error("Access denied. You cannot add revisions to another user's article.");
      err.statusCode = 403;
      throw err;
    }

    if (!data.title || !data.title.trim()) {
      const err = new Error("Revision title is required.");
      err.statusCode = 400;
      throw err;
    }

    if (!data.contentHTML || !data.contentHTML.trim()) {
      const err = new Error("Revision content is required.");
      err.statusCode = 400;
      throw err;
    }

    if (data.sources && Array.isArray(data.sources) && data.sources.length > 0) {
      const sourceCheck = validateArticleSources(data.sources, { requireMinimum: false });
      if (!sourceCheck.valid) {
        const err = new Error("Invalid source records in revision.");
        err.statusCode = 400;
        err.details = sourceCheck.errors;
        throw err;
      }
    }

    // Calculate next revision number
    const latestRevision = await articleRepository.findLatestRevision(articleId);
    const nextRevisionNumber = latestRevision ? latestRevision.revisionNumber + 1 : 1;

    const revision = await articleRepository.createRevision({
      articleId: article._id,
      revisionNumber: nextRevisionNumber,
      title: data.title.trim(),
      summary: data.summary ? data.summary.trim() : "",
      contentHTML: sanitizeArticleHTML(data.contentHTML),
      sources: data.sources || [],
      contributorId: user.id || user._id,
      changeNote: data.changeNote || `Revision #${nextRevisionNumber}`
    });

    article.currentRevisionId = revision._id;
    await article.save();

    return { article, revision };
  }

  /**
   * Get contributor's articles with pagination and filtering
   * Supports scoping to organizationId or personal articles
   */
  async getMyArticles(user, query = {}) {
    if (!user || (!user.id && !user._id)) {
      const err = new Error("User authentication required.");
      err.statusCode = 401;
      throw err;
    }

    const currentUserId = (user.id || user._id).toString();
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(query.pageSize, 10) || 20));

    const filter = {};
    if (query.status) {
      const upperStatus = query.status.toUpperCase();
      if (ARTICLE_STATUSES[upperStatus]) {
        filter.status = upperStatus;
      }
    }

    let articlesResult;
    let counts;

    if (query.organizationId) {
      const OrganizationMembership = require("../../models/OrganizationMembership");
      const membership = await OrganizationMembership.findOne({
        organizationId: query.organizationId,
        userId: currentUserId,
        status: "ACTIVE"
      });

      if (!membership && !user.isAdmin && user.role !== "admin") {
        const err = new Error("Access denied. You do not hold an active membership in this organization.");
        err.statusCode = 403;
        throw err;
      }

      articlesResult = await articleRepository.findArticlesByOrganization(
        query.organizationId,
        filter,
        { page, pageSize }
      );
      counts = await articleRepository.countOrganizationArticlesByStatus(query.organizationId);
    } else {
      filter.organizationId = null;
      articlesResult = await articleRepository.findArticlesByContributor(
        currentUserId,
        filter,
        { page, pageSize }
      );
      counts = await articleRepository.countContributorArticlesByStatus(currentUserId);
    }

    return {
      articles: articlesResult.articles,
      pagination: {
        page,
        pageSize,
        total: articlesResult.total,
        totalPages: Math.ceil(articlesResult.total / pageSize) || 1
      },
      counts
    };
  }

  /**
   * Submit an article draft into the SUBMITTED editorial boundary
   */
  async submitArticle(user, articleId) {
    if (!user || (!user.id && !user._id)) {
      const err = new Error("User authentication required.");
      err.statusCode = 401;
      throw err;
    }

    const currentUserId = (user.id || user._id).toString();
    const article = await articleRepository.findArticleById(articleId);
    if (!article) {
      const err = new Error("Article not found.");
      err.statusCode = 404;
      throw err;
    }

    const isAuthor = article.contributorId.toString() === currentUserId;
    const isAdmin = isPlatformAdmin(user);
    let canSubmitOrgArticle = false;

    if (article.organizationId) {
      const Organization = require("../../models/Organization");
      const org = await Organization.findById(article.organizationId);
      if (org && org.status === "SUSPENDED") {
        const err = new Error("This organization is suspended. Publishing and submission are disabled.");
        err.statusCode = 403;
        err.details = [{ code: "ORG_SUSPENDED", message: err.message }];
        throw err;
      }

      const OrganizationMembership = require("../../models/OrganizationMembership");
      const membership = await OrganizationMembership.findOne({
        organizationId: article.organizationId,
        userId: currentUserId,
        status: "ACTIVE"
      });

      if (membership) {
        if (membership.role === "EDITOR" || membership.role === "OWNER" || isAuthor) {
          canSubmitOrgArticle = true;
        }
      }
    }

    if (!isAuthor && !isAdmin && !canSubmitOrgArticle) {
      const err = new Error("Access denied. You cannot submit another user's article.");
      err.statusCode = 403;
      throw err;
    }

    // Check status
    if (article.status === ARTICLE_STATUSES.SUBMITTED) {
      const err = new Error("This article has already been submitted and is awaiting review.");
      err.statusCode = 400;
      err.details = [{ code: "ALREADY_SUBMITTED", message: err.message }];
      throw err;
    }

    if (article.status === ARTICLE_STATUSES.PUBLISHED) {
      const err = new Error("This article is already published.");
      err.statusCode = 400;
      err.details = [{ code: "ALREADY_PUBLISHED", message: err.message }];
      throw err;
    }

    // Load current revision
    const currentRevision = article.currentRevisionId
      ? await articleRepository.findRevisionById(article.currentRevisionId)
      : null;

    if (!currentRevision) {
      const err = new Error("Article has no content revision to submit.");
      err.statusCode = 400;
      err.details = [{ code: "NO_CONTENT", message: err.message }];
      throw err;
    }

    const errors = [];

    // Title validation
    if (!currentRevision.title || !currentRevision.title.trim()) {
      errors.push({
        code: "TITLE_REQUIRED",
        message: "Article title is required before submission."
      });
    }

    // Category validation
    if (!article.categoryId) {
      errors.push({
        code: "CATEGORY_REQUIRED",
        message: "A controlled category must be selected before submission."
      });
    }

    // Content validation
    const contentText = currentRevision.contentHTML
      ? currentRevision.contentHTML.replace(/<[^>]*>/g, "").trim()
      : "";
    if (!contentText) {
      errors.push({
        code: "CONTENT_REQUIRED",
        message: "Article content body is required before submission."
      });
    }

    // Sources validation (strictly requires minimum 2 verified sources)
    const sourceCheck = validateArticleSources(currentRevision.sources || [], {
      requireMinimum: true,
      minCount: 2
    });

    if (!sourceCheck.valid) {
      errors.push(...sourceCheck.errors);
    }

    // Image Alt Text Validation (Part 13)
    if (article.coverMediaId) {
      try {
        const MediaAsset = require("../../models/MediaAsset");
        const coverId = article.coverMediaId?._id || article.coverMediaId;
        const fetchedAsset = await MediaAsset.findById(coverId);
        const coverAsset = fetchedAsset || (typeof article.coverMediaId === "object" ? article.coverMediaId : null);
        if (coverAsset && !coverAsset.altText && !coverAsset.isDecorative) {
          errors.push({
            code: "COVER_ALT_REQUIRED",
            message: "The cover image requires descriptive alt text before submission (or mark as decorative)."
          });
        }
      } catch (e) {
        // Safe skip if model not connected
      }
    }

    if (currentRevision.contentHTML && currentRevision.contentHTML.includes("<img")) {
      const imgTags = currentRevision.contentHTML.match(/<img\b[^>]*>/gi) || [];
      for (const imgTag of imgTags) {
        const altMatch = imgTag.match(/\balt\s*=\s*(?:'([^']*)'|"([^"]*)"|([^\s>]+))/i);
        const altVal = altMatch ? (altMatch[1] || altMatch[2] || altMatch[3] || "").trim() : "";
        const isDecorative =
          /data-decorative\s*=\s*['"]?true['"]?/i.test(imgTag) ||
          /role\s*=\s*['"]?presentation['"]?/i.test(imgTag);

        if (!altVal && !isDecorative) {
          errors.push({
            code: "IMAGE_ALT_REQUIRED",
            message: "All images embedded in the article body require descriptive alt text before submission."
          });
          break;
        }
      }
    }

    // Image Count Quota Check (Phase 8 Part 10 & 26)
    try {
      const quotaService = require("../quota/quota.service");
      const imgQuota = await quotaService.validateArticleImageLimit(article, currentRevision);
      if (!imgQuota.valid) {
        errors.push({
          code: imgQuota.code,
          message: imgQuota.message,
          limit: imgQuota.limit,
          count: imgQuota.count
        });
      }
    } catch (e) {
      console.warn("Quota image check warning:", e.message);
    }

    if (errors.length > 0) {
      const err = new Error("Article submission requirements not met.");
      err.statusCode = 400;
      err.details = errors;
      throw err;
    }

    // Move status to SUBMITTED
    article.status = ARTICLE_STATUSES.SUBMITTED;
    article.trustTierAtSubmission = user.trustTier || "NEW";
    await article.save();

    // Enqueue for automated verification pipeline
    try {
      const verificationJobService = require("../verification/verificationJob.service");
      verificationJobService.enqueue(article._id);
    } catch (e) {
      console.warn("Verification enqueue warning:", e.message);
    }

    return {
      valid: true,
      message: "Article submitted successfully.",
      article,
      currentRevision
    };
  }

  /**
   * Atomically publish an article revision (Part 16)
   * 
   * @param {string|ObjectId} articleId 
   * @param {Object} options - { moderatorId, revisionId, reason }
   * @returns {Promise<Object>} Published article
   */
  async publishArticle(articleId, options = {}) {
    const article = await articleRepository.findArticleById(articleId);
    if (!article) {
      throw new Error(`Article ${articleId} not found for publishing.`);
    }

    const revisionId = options.revisionId || article.currentRevisionId;
    const now = new Date();

    // Published Article Quota Enforcement (Phase 8 Part 10, 11, 12, 13)
    const quotaService = require("../quota/quota.service");
    const pubQuota = await quotaService.canPublishArticle({
      contributorId: article.contributorId,
      organizationId: article.organizationId || null
    });

    if (!pubQuota.allowed) {
      // Record publication eligibility without mutating editorial status to a rejected state
      article.publicationEligibility = {
        allowed: false,
        reason: pubQuota.code || "PLAN_ARTICLE_LIMIT_REACHED"
      };
      await article.save();

      const err = new Error(pubQuota.message || "Plan published article limit reached.");
      err.statusCode = 403;
      err.code = pubQuota.code || "PLAN_ARTICLE_LIMIT_REACHED";
      err.limit = pubQuota.limit;
      err.used = pubQuota.used;
      throw err;
    }

    article.publicationEligibility = {
      allowed: true,
      reason: null
    };

    article.status = ARTICLE_STATUSES.PUBLISHED;
    article.publishedRevisionId = revisionId;
    article.publishedAt = now;
    article.lastPublicUpdateAt = now;
    article.verificationState = VERIFICATION_STATES.VERIFIED;
    article.slaDeadline = null; // Clear SLA upon publication
    if (options.moderatorId) {
      article.moderatorId = options.moderatorId;
    }

    await article.save();
    return article;
  }
}

module.exports = new ArticleService();
