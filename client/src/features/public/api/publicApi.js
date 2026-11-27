// client/src/features/public/api/publicApi.js

import api from "../../../api/axios";

/**
 * Fetch the six controlled categories with published article counts
 */
export async function getPublicCategories() {
  const response = await api.get("/public/categories");
  return response.data.categories || [];
}

/**
 * Fetch paginated list of published reference articles with optional category filter and sort
 */
export async function getPublicArticles(params = {}) {
  const response = await api.get("/public/articles", { params });
  return response.data;
}

/**
 * Fetch single published reference article reader dossier by canonical slug
 */
export async function getPublicArticleBySlug(slug) {
  const response = await api.get(`/public/articles/${encodeURIComponent(slug)}`);
  return response.data.article;
}

/**
 * Search across published reference articles
 */
export async function searchPublicArticles(params = {}) {
  const response = await api.get("/public/search", { params });
  return response.data;
}

/**
 * Fetch public contributor profile and published references
 */
export async function getPublicContributor(idOrSlug) {
  const response = await api.get(`/public/contributors/${encodeURIComponent(idOrSlug)}`);
  return response.data;
}

/**
 * Fetch public organization profile and published references by slug
 */
export async function getPublicOrganization(slug) {
  const response = await api.get(`/public/organizations/${encodeURIComponent(slug)}`);
  return response.data;
}

