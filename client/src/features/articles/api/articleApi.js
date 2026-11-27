// client/src/features/articles/api/articleApi.js

import api from "../../../api/axios";

/**
 * Fetch the six controlled categories for Gilgit-Baltistan
 */
export async function getCategories() {
  const response = await api.get("/categories");
  return response.data.categories || [];
}

/**
 * Fetch the current authenticated contributor's articles with optional status and pagination
 */
export async function getMyArticles(params = {}) {
  const response = await api.get("/articles/mine", { params });
  return response.data;
}

/**
 * Fetch an article draft and its current revision by article ID
 */
export async function getArticle(id) {
  const response = await api.get(`/articles/${id}`);
  return response.data;
}

/**
 * Create a new article draft (creates Article record and Revision #1)
 */
export async function createArticle(data) {
  const response = await api.post("/articles", data);
  return response.data;
}

/**
 * Update an existing article draft metadata and/or content
 */
export async function updateArticle(id, data) {
  const response = await api.patch(`/articles/${id}`, data);
  return response.data;
}

/**
 * Create an explicit new immutable revision snapshot for an article
 */
export async function createRevision(id, data) {
  const response = await api.post(`/articles/${id}/revisions`, data);
  return response.data;
}

/**
 * Submit an article draft into the SUBMITTED editorial workflow boundary
 */
export async function submitArticle(id) {
  const response = await api.post(`/articles/${id}/submit`);
  return response.data;
}
