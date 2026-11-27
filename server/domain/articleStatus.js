// server/domain/articleStatus.js

/**
 * Article Status Lifecycle Enum
 * 
 * Note on architectural decision:
 * 'APPROVED' is omitted intentionally. In the 8bloggen editorial model,
 * moderator approval immediately executes publication to the live reference index;
 * approval is recorded as an immutable audit event in moderation logs rather
 * than leaving an article in a detached limbo state.
 */
const ARTICLE_STATUSES = Object.freeze({
  DRAFT: "DRAFT",
  SUBMITTED: "SUBMITTED",
  AUTOMATED_CHECK: "AUTOMATED_CHECK",
  NEEDS_CHANGES: "NEEDS_CHANGES",
  MODERATOR_REVIEW: "MODERATOR_REVIEW",
  PUBLISHED: "PUBLISHED",
  UPDATE_PENDING: "UPDATE_PENDING",
  CORRECTION_PENDING: "CORRECTION_PENDING",
  ARCHIVED: "ARCHIVED",
  REJECTED: "REJECTED"
});

const ALL_ARTICLE_STATUSES = Object.freeze(Object.values(ARTICLE_STATUSES));

const isValidArticleStatus = (status) => ALL_ARTICLE_STATUSES.includes(status);

module.exports = {
  ARTICLE_STATUSES,
  ALL_ARTICLE_STATUSES,
  isValidArticleStatus
};
