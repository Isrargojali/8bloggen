// client/src/features/advertising/api/adsApi.js

import axios from "../../../api/axios";

/**
 * Fetch a single contextual ad for a given placement.
 */
export async function fetchPublicAd({ placement, category, articleId, exclude } = {}) {
  const params = new URLSearchParams();
  if (placement) params.append("placement", placement);
  if (category) params.append("category", category);
  if (articleId) params.append("articleId", articleId);
  if (exclude && exclude.length > 0) params.append("exclude", exclude.join(","));

  const res = await axios.get(`/public/ads?${params.toString()}`);
  return res.data;
}

/**
 * Record an ad impression event cleanly.
 */
export async function recordImpression(creativeId, { placement, articleId, categoryId } = {}) {
  if (!creativeId) return;
  try {
    const res = await axios.post(`/public/ads/${creativeId}/impression`, {
      placement,
      articleId,
      categoryId
    });
    return res.data;
  } catch {
    // Fail silently on analytics error
    return null;
  }
}

// =========================================================================
// ADMIN API
// =========================================================================

export async function getAdvertisingSummary() {
  const res = await axios.get("/admin/advertising/summary");
  return res.data;
}

export async function getCampaignAnalytics(campaignId) {
  const res = await axios.get(`/admin/advertising/campaigns/${campaignId}/analytics`);
  return res.data;
}

export async function listAdvertisers(params = {}) {
  const res = await axios.get("/admin/advertising/advertisers", { params });
  return res.data;
}

export async function createAdvertiser(payload) {
  const res = await axios.post("/admin/advertising/advertisers", payload);
  return res.data;
}

export async function updateAdvertiser(id, payload) {
  const res = await axios.patch(`/admin/advertising/advertisers/${id}`, payload);
  return res.data;
}

export async function listCampaigns(params = {}) {
  const res = await axios.get("/admin/advertising/campaigns", { params });
  return res.data;
}

export async function createCampaign(payload) {
  const res = await axios.post("/admin/advertising/campaigns", payload);
  return res.data;
}

export async function getCampaign(id) {
  const res = await axios.get(`/admin/advertising/campaigns/${id}`);
  return res.data;
}

export async function updateCampaign(id, payload) {
  const res = await axios.patch(`/admin/advertising/campaigns/${id}`, payload);
  return res.data;
}

export async function activateCampaign(id) {
  const res = await axios.post(`/admin/advertising/campaigns/${id}/activate`);
  return res.data;
}

export async function pauseCampaign(id) {
  const res = await axios.post(`/admin/advertising/campaigns/${id}/pause`);
  return res.data;
}

export async function cancelCampaign(id) {
  const res = await axios.post(`/admin/advertising/campaigns/${id}/cancel`);
  return res.data;
}

export async function listCreatives(campaignId) {
  const res = await axios.get(`/admin/advertising/campaigns/${campaignId}/creatives`);
  return res.data;
}

export async function createCreative(campaignId, payload) {
  const res = await axios.post(`/admin/advertising/campaigns/${campaignId}/creatives`, payload);
  return res.data;
}

export async function updateCreative(id, payload) {
  const res = await axios.patch(`/admin/advertising/creatives/${id}`, payload);
  return res.data;
}
