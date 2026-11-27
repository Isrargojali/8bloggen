// client/src/features/plans/api/plansApi.js

import axios from "axios";

const API_BASE = "/api";

function getAuthHeaders() {
  const token = localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Fetch active plans (public or authenticated)
 */
export async function getPlans(type = "") {
  const query = type ? `?type=${type}` : "";
  const res = await axios.get(`${API_BASE}/plans${query}`, {
    headers: getAuthHeaders()
  });
  return res.data;
}

/**
 * Fetch authenticated contributor's personal subscription
 */
export async function getMySubscription() {
  const res = await axios.get(`${API_BASE}/subscriptions/me`, {
    headers: getAuthHeaders()
  });
  return res.data;
}

/**
 * Fetch authenticated contributor's personal usage snapshot
 */
export async function getMyUsage() {
  const res = await axios.get(`${API_BASE}/usage/me`, {
    headers: getAuthHeaders()
  });
  return res.data;
}

/**
 * Fetch organization subscription (Owner only)
 */
export async function getOrgSubscription(orgId) {
  const res = await axios.get(`${API_BASE}/organizations/${orgId}/subscription`, {
    headers: getAuthHeaders()
  });
  return res.data;
}

/**
 * Fetch organization usage snapshot (Active members)
 */
export async function getOrgUsage(orgId) {
  const res = await axios.get(`${API_BASE}/organizations/${orgId}/usage`, {
    headers: getAuthHeaders()
  });
  return res.data;
}

/**
 * Admin: List all plans
 */
export async function getAdminPlans() {
  const res = await axios.get(`${API_BASE}/admin/plans`, {
    headers: getAuthHeaders()
  });
  return res.data;
}

/**
 * Admin: Create a new plan
 */
export async function createAdminPlan(data) {
  const res = await axios.post(`${API_BASE}/admin/plans`, data, {
    headers: getAuthHeaders()
  });
  return res.data;
}

/**
 * Admin: Update existing plan
 */
export async function updateAdminPlan(planId, data) {
  const res = await axios.patch(`${API_BASE}/admin/plans/${planId}`, data, {
    headers: getAuthHeaders()
  });
  return res.data;
}

/**
 * Admin: Deactivate a plan
 */
export async function deactivateAdminPlan(planId) {
  const res = await axios.post(`${API_BASE}/admin/plans/${planId}/deactivate`, {}, {
    headers: getAuthHeaders()
  });
  return res.data;
}

/**
 * Admin: Activate a plan
 */
export async function activateAdminPlan(planId) {
  const res = await axios.post(`${API_BASE}/admin/plans/${planId}/activate`, {}, {
    headers: getAuthHeaders()
  });
  return res.data;
}

/**
 * Admin: Manually assign a plan to a user or organization
 */
export async function assignAdminPlan(data) {
  const res = await axios.post(`${API_BASE}/admin/subscriptions/assign-plan`, data, {
    headers: getAuthHeaders()
  });
  return res.data;
}

/**
 * Admin: Get subscription events audit trail
 */
export async function getAdminSubscriptionEvents(params = {}) {
  const res = await axios.get(`${API_BASE}/admin/subscriptions/events`, {
    headers: getAuthHeaders(),
    params
  });
  return res.data;
}
