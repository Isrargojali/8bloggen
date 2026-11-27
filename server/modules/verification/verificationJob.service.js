// server/modules/verification/verificationJob.service.js

const verificationService = require("./verification.service");
const VerificationEvent = require("../../models/VerificationEvent");
const Article = require("../../models/Article");
const { ARTICLE_STATUSES } = require("../../domain/articleStatus");
const { VERIFICATION_STATES } = require("../../domain/verificationStates");

/**
 * In-process asynchronous job queue for automated source verification.
 * Follows a safe boundary pattern capable of migrating to an external queue (BullMQ/Redis) in future phases.
 */
class VerificationJobService {
  constructor() {
    this.queue = [];
    this.isProcessing = false;
  }

  /**
   * Enqueue an article ID for asynchronous verification.
   * 
   * @param {string|ObjectId} articleId 
   */
  enqueue(articleId) {
    this.queue.push(articleId);
    // Process asynchronously without blocking the calling request
    setImmediate(() => this.processNext());
  }

  async processNext() {
    if (this.isProcessing || this.queue.length === 0) return;

    this.isProcessing = true;
    const articleId = this.queue.shift();

    try {
      await verificationService.runPipeline(articleId);
    } catch (err) {
      console.error(`Automated verification failed for article ${articleId}:`, err);

      // Part 41: Fail-safe recovery
      try {
        const article = await Article.findById(articleId);
        if (article) {
          await VerificationEvent.create({
            articleId: article._id,
            revisionId: article.currentRevisionId || article._id,
            stage: "STAGE_0_STRUCTURAL",
            status: "FAILED",
            inputSummary: { error: "Verification pipeline exception" },
            result: { error: err.message || "Internal verification engine error" }
          });

          // Route to human review — never publish on failure
          article.status = ARTICLE_STATUSES.MODERATOR_REVIEW;
          article.verificationState = VERIFICATION_STATES.PENDING_REVIEW;
          article.slaDeadline = new Date(Date.now() + 24 * 60 * 60 * 1000);
          await article.save();
        }
      } catch (recoveryErr) {
        console.error("Critical failure during verification recovery:", recoveryErr);
      }
    } finally {
      this.isProcessing = false;
      if (this.queue.length > 0) {
        setImmediate(() => this.processNext());
      }
    }
  }

  /**
   * Safe, idempotent startup recovery scan for stalled articles.
   * If the process restarts while articles are in SUBMITTED or AUTOMATED_CHECK status,
   * discover them and re-enqueue them for processing.
   */
  async recoverStalledSubmissions() {
    try {
      const isDbConnected = Article.db && Article.db.readyState === 1;
      if (!isDbConnected) {
        return { recovered: 0, skipped: true };
      }

      const stalledArticles = await Article.find({
        status: { $in: [ARTICLE_STATUSES.SUBMITTED, ARTICLE_STATUSES.AUTOMATED_CHECK] }
      }).limit(50);

      if (!stalledArticles || stalledArticles.length === 0) {
        return { recovered: 0 };
      }

      console.log(`[VerificationJobService] Found ${stalledArticles.length} stalled article(s) awaiting verification.`);
      let count = 0;
      for (const article of stalledArticles) {
        const idStr = article._id.toString();
        const isInQueue = this.queue.some(item => (item.toString ? item.toString() : item) === idStr);
        if (!isInQueue) {
          this.enqueue(article._id);
          count++;
        }
      }
      return { recovered: count };
    } catch (err) {
      console.error("[VerificationJobService] Failed to execute startup recovery scan:", err.message);
      return { error: err.message };
    }
  }
}

module.exports = new VerificationJobService();
