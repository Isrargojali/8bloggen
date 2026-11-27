// server/modules/verification/verification.service.js

const { validateArticleSources } = require("../../services/sourceValidationService");
const urlSafetyService = require("../../services/urlSafetyService");
const claimSupportProvider = require("./claimSupportProvider");
const VerificationEvent = require("../../models/VerificationEvent");
const Article = require("../../models/Article");
const ArticleRevision = require("../../models/ArticleRevision");
const User = require("../../models/User");
const Category = require("../../models/Category");
const { ARTICLE_STATUSES } = require("../../domain/articleStatus");
const { TRUST_TIERS } = require("../../domain/trustTiers");
const { VERIFICATION_STATES } = require("../../domain/verificationStates");

class VerificationService {
  /**
   * Run the complete multi-stage automated verification pipeline on a submitted article.
   * 
   * @param {string|ObjectId} articleId 
   * @returns {Promise<Object>} Verification summary & routing outcome
   */
  async runPipeline(articleId) {
    const article = await Article.findById(articleId).populate("categoryId", "name slug key");
    if (!article) {
      throw new Error(`Article ${articleId} not found for verification.`);
    }

    const revision = await ArticleRevision.findById(article.currentRevisionId);
    if (!revision) {
      throw new Error(`Current revision not found for article ${articleId}.`);
    }

    let trustTier = article.trustTierAtSubmission || TRUST_TIERS.NEW;
    try {
      const contributor = await User.findById(article.contributorId);
      if (contributor && contributor.trustTier) {
        trustTier = contributor.trustTier;
      }
    } catch {
      // Fallback to article.trustTierAtSubmission
    }

    // Transition into AUTOMATED_CHECK status while pipeline runs
    article.status = ARTICLE_STATUSES.AUTOMATED_CHECK;
    await article.save();

    // ------------------------------------------------------------------
    // STAGE 0: Deterministic Structural Validation
    // ------------------------------------------------------------------
    const stage0Result = await this.executeStage0(article, revision);
    if (!stage0Result.valid) {
      await VerificationEvent.create({
        articleId: article._id,
        revisionId: revision._id,
        stage: "STAGE_0_STRUCTURAL",
        status: "FAILED",
        inputSummary: { sourceCount: revision.sources?.length || 0, title: revision.title },
        result: { errors: stage0Result.errors }
      });

      article.status = ARTICLE_STATUSES.NEEDS_CHANGES;
      article.verificationState = VERIFICATION_STATES.FLAGGED;
      await article.save();

      return {
        success: false,
        routedTo: ARTICLE_STATUSES.NEEDS_CHANGES,
        failedStage: "STAGE_0_STRUCTURAL",
        errors: stage0Result.errors
      };
    }

    await VerificationEvent.create({
      articleId: article._id,
      revisionId: revision._id,
      stage: "STAGE_0_STRUCTURAL",
      status: "PASSED",
      inputSummary: { sourceCount: revision.sources.length },
      result: { valid: true }
    });

    // ------------------------------------------------------------------
    // STAGE 1: Web Source Reachability & SSRF Safe Inspection
    // ------------------------------------------------------------------
    const webSources = (revision.sources || []).filter((s) => s.type === "web");
    const stage1Failures = [];

    for (const src of webSources) {
      const probeResult = await urlSafetyService.probeWebSource(src.url);

      await VerificationEvent.create({
        articleId: article._id,
        revisionId: revision._id,
        sourceId: src.sourceId || src._id?.toString() || "",
        stage: "STAGE_1_REACHABILITY",
        status: probeResult.reachable ? "PASSED" : "FAILED",
        inputSummary: { url: src.url, title: src.title },
        result: probeResult
      });

      if (!probeResult.reachable) {
        stage1Failures.push({
          sourceId: src.sourceId,
          title: src.title,
          url: src.url,
          error: probeResult.error || "Web address could not be reached"
        });
      }
    }

    // If any web source failed reachability -> route to NEEDS_CHANGES
    if (stage1Failures.length > 0) {
      article.status = ARTICLE_STATUSES.NEEDS_CHANGES;
      article.verificationState = VERIFICATION_STATES.FLAGGED;
      await article.save();

      return {
        success: false,
        routedTo: ARTICLE_STATUSES.NEEDS_CHANGES,
        failedStage: "STAGE_1_REACHABILITY",
        errors: stage1Failures.map((f) => ({
          code: "SOURCE_UNREACHABLE",
          sourceId: f.sourceId,
          message: `Source '${f.title}' could not be reached (${f.error}). Replace or correct the source URL.`
        }))
      };
    }

    // ------------------------------------------------------------------
    // NON-NEGOTIABLE RULE: Oral / Local Sources Always Require Human Review
    // ------------------------------------------------------------------
    const hasOralSources = (revision.sources || []).some((s) => s.type === "oral");
    if (hasOralSources) {
      await this.routeToModeratorReview(article, "ORAL_SOURCES_REQUIRE_HUMAN_REVIEW");
      return {
        success: true,
        routedTo: ARTICLE_STATUSES.MODERATOR_REVIEW,
        reason: "Oral/local sources require human review before publication."
      };
    }

    // ------------------------------------------------------------------
    // STAGE 2: Claim Support Analysis (Advisory Boundary)
    // ------------------------------------------------------------------
    const stage2Result = await claimSupportProvider.evaluate({
      title: revision.title,
      summary: revision.summary,
      contentHTML: revision.contentHTML,
      sources: revision.sources
    });

    await VerificationEvent.create({
      articleId: article._id,
      revisionId: revision._id,
      stage: "STAGE_2_CLAIM_SUPPORT",
      status:
        stage2Result.outcome === "SUPPORTED"
          ? "PASSED"
          : stage2Result.outcome === "SKIPPED"
          ? "SKIPPED"
          : stage2Result.outcome === "UNCERTAIN"
          ? "UNCERTAIN"
          : "FAILED",
      inputSummary: { title: revision.title },
      result: stage2Result
    });

    if (stage2Result.outcome === "UNSUPPORTED") {
      article.status = ARTICLE_STATUSES.NEEDS_CHANGES;
      article.verificationState = VERIFICATION_STATES.FLAGGED;
      await article.save();

      return {
        success: false,
        routedTo: ARTICLE_STATUSES.NEEDS_CHANGES,
        failedStage: "STAGE_2_CLAIM_SUPPORT",
        errors: [{ code: "CLAIM_UNSUPPORTED", message: stage2Result.reason }]
      };
    }

    // ------------------------------------------------------------------
    // ROUTING BY TRUST TIER
    // ------------------------------------------------------------------
    // NEW contributors ALWAYS go to MODERATOR_REVIEW
    if (trustTier === TRUST_TIERS.NEW) {
      await this.routeToModeratorReview(article, "NEW_CONTRIBUTOR_REVIEW");
      return {
        success: true,
        routedTo: ARTICLE_STATUSES.MODERATOR_REVIEW,
        reason: "New contributor submission requires editorial evaluation."
      };
    }

    // TRUSTED contributors may auto-publish ONLY when Stage 2 is explicitly SUPPORTED
    if (trustTier === TRUST_TIERS.TRUSTED && stage2Result.outcome === "SUPPORTED") {
      const articleService = require("../articles/article.service");
      const publishedArticle = await articleService.publishArticle(article._id, {
        reason: "TRUSTED_AUTHOR_ALL_AUTOMATED_CHECKS_PASSED"
      });

      return {
        success: true,
        routedTo: ARTICLE_STATUSES.PUBLISHED,
        article: publishedArticle,
        reason: "Trusted contributor submission verified and published."
      };
    }

    // If Stage 2 was SKIPPED or UNCERTAIN, even for TRUSTED author -> route to human moderation
    await this.routeToModeratorReview(article, "STAGE_2_ADVISORY_HUMAN_REVIEW");
    return {
      success: true,
      routedTo: ARTICLE_STATUSES.MODERATOR_REVIEW,
      reason: "Claim analysis deferred to moderator evaluation."
    };
  }

  /**
   * Stage 0 Deterministic validation
   */
  async executeStage0(article, revision) {
    const errors = [];

    if (!revision.title || !revision.title.trim()) {
      errors.push({ code: "TITLE_REQUIRED", message: "Article title is required." });
    }

    if (!article.categoryId) {
      errors.push({ code: "CATEGORY_REQUIRED", message: "Controlled category is required." });
    } else {
      const categoryExists = await Category.exists({ _id: article.categoryId });
      if (!categoryExists) {
        errors.push({ code: "INVALID_CATEGORY", message: "Referenced category does not exist." });
      }
    }

    const textContent = revision.contentHTML
      ? revision.contentHTML.replace(/<[^>]*>/g, "").trim()
      : "";
    if (!textContent || textContent.length < 20) {
      errors.push({ code: "CONTENT_REQUIRED", message: "Substantial article body content is required." });
    }

    const sourceCheck = validateArticleSources(revision.sources || [], {
      requireMinimum: true,
      minCount: 2
    });

    if (!sourceCheck.valid) {
      errors.push(...sourceCheck.errors);
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Route an article to MODERATOR_REVIEW with a 24-hour SLA deadline.
   */
  async routeToModeratorReview(article, reason = "") {
    article.status = ARTICLE_STATUSES.MODERATOR_REVIEW;
    article.slaDeadline = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24-hour SLA
    article.verificationState = VERIFICATION_STATES.PENDING_REVIEW;
    await article.save();
  }
}

module.exports = new VerificationService();
