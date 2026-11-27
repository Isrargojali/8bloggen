// client/src/features/organizations/api/organizationApi.js

import axios from "../../../api/axios";

export const createOrganization = async (data) => {
  const res = await axios.post("/organizations", data);
  return res.data;
};

export const getMyOrganizations = async () => {
  const res = await axios.get("/organizations/mine");
  return res.data?.organizations || [];
};

export const getOrganization = async (id) => {
  const res = await axios.get(`/organizations/${id}`);
  return res.data;
};

export const updateOrganization = async (id, data) => {
  const res = await axios.patch(`/organizations/${id}`, data);
  return res.data;
};

export const getOrganizationMembers = async (id) => {
  const res = await axios.get(`/organizations/${id}/members`);
  return res.data?.members || [];
};

export const inviteOrganizationMember = async (id, { email, role }) => {
  const res = await axios.post(`/organizations/${id}/members/invite`, { email, role });
  return res.data;
};

export const updateOrganizationMemberRole = async (id, userId, role) => {
  const res = await axios.patch(`/organizations/${id}/members/${userId}/role`, { role });
  return res.data;
};

export const removeOrganizationMember = async (id, userId) => {
  const res = await axios.delete(`/organizations/${id}/members/${userId}`);
  return res.data;
};

// Admin Endpoints (8bloggen Admin Desk)
export const getAdminOrganizations = async (params = {}) => {
  const res = await axios.get("/admin/organizations", { params });
  return res.data;
};

export const getAdminOrganization = async (id) => {
  const res = await axios.get(`/admin/organizations/${id}`);
  return res.data;
};

export const verifyOrganization = async (id) => {
  const res = await axios.post(`/admin/organizations/${id}/verify`);
  return res.data;
};

export const rejectOrganizationVerification = async (id, reason) => {
  const res = await axios.post(`/admin/organizations/${id}/reject-verification`, { reason });
  return res.data;
};

export const suspendOrganization = async (id, reason) => {
  const res = await axios.post(`/admin/organizations/${id}/suspend`, { reason });
  return res.data;
};

export const restoreOrganization = async (id) => {
  const res = await axios.post(`/admin/organizations/${id}/restore`);
  return res.data;
};

// Aliases for admin actions
export const getAdminOrganizationById = getAdminOrganization;
export const adminVerifyOrganization = verifyOrganization;
export const adminRejectOrganizationVerification = rejectOrganizationVerification;
export const adminSuspendOrganization = suspendOrganization;
export const adminRestoreOrganization = restoreOrganization;

// Public Reference Endpoint
export const getPublicOrganization = async (slug, params = {}) => {
  const res = await axios.get(`/public/organizations/${slug}`, { params });
  return res.data;
};
