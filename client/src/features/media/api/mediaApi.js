// client/src/features/media/api/mediaApi.js

import api from "../../../api/axios";

/**
 * Upload a media asset with multipart form data
 */
export async function uploadMedia(formData) {
  const response = await api.post("/media", formData, {
    headers: {
      "Content-Type": "multipart/form-data"
    }
  });
  return response.data;
}

/**
 * List media assets for caller or active organization
 */
export async function getMyMedia(params = {}) {
  const response = await api.get("/media/mine", { params });
  return response.data;
}

/**
 * Fetch storage usage metrics (bytes and total count)
 */
export async function getMediaMetrics(params = {}) {
  const response = await api.get("/media/metrics", { params });
  return response.data;
}

/**
 * Fetch single media asset by ID
 */
export async function getMediaById(id) {
  const response = await api.get(`/media/${id}`);
  return response.data.asset;
}

/**
 * Update media metadata (altText, caption, credit, rights, isDecorative)
 */
export async function updateMedia(id, data) {
  const response = await api.patch(`/media/${id}`, data);
  return response.data;
}

/**
 * Soft-delete media asset (blocked if used in published article)
 */
export async function deleteMedia(id) {
  const response = await api.delete(`/media/${id}`);
  return response.data;
}

/**
 * Set organization logo from a MediaAsset (OWNER only)
 */
export async function setOrganizationLogo(orgId, mediaId) {
  const response = await api.patch(`/organizations/${orgId}/logo`, { mediaId });
  return response.data;
}
