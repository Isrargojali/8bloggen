// client/src/features/moderation/api/moderationApi.js

import api from "../../../api/axios";

/**
 * Fetch paginated queue of articles in MODERATOR_REVIEW
 */
export async function getModerationQueue(params = {}) {
  const response = await api.get("/moderation/queue", { params });
  return response.data;
}

/**
 * Fetch full article review dossier (article, revision, sources, events, contributor stats)
 */
export async function getArticleForReview(articleId) {
  const response = await api.get(`/moderation/articles/${articleId}`);
  return response.data;
}

/**
 * Claim an article in the queue
 */
export async function claimArticle(articleId) {
  const response = await api.post(`/moderation/articles/${articleId}/claim`);
  return response.data;
}

/**
 * Approve article revision and publish atomically
 */
export async function approveArticle(articleId, data = {}) {
  const response = await api.post(`/moderation/articles/${articleId}/approve`, data);
  return response.data;
}

/**
 * Request changes with structured feedback items
 */
export async function requestChanges(articleId, data = {}) {
  const response = await api.post(`/moderation/articles/${articleId}/request-changes`, data);
  return response.data;
}

/**
 * Reject article with required reason
 */
export async function rejectArticle(articleId, data = {}) {
  const response = await api.post(`/moderation/articles/${articleId}/reject`, data);
  return response.data;
}

/**
 * Fetch moderation event audit log
 */
export async function getModerationEvents(params = {}) {
  const response = await api.get("/moderation/events", { params });
  return response.data;
}
