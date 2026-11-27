// server/middleware/roleMiddleware.js

const Organization = require("../models/Organization");
const OrganizationMembership = require("../models/OrganizationMembership");
const { hasMinOrgRole, ORGANIZATION_ROLES } = require("../domain/organizationRoles");
const { ORGANIZATION_STATUSES, MEMBERSHIP_STATUSES } = require("../domain/organizationStatus");
const { isPlatformAdmin } = require("../utils/authUtils");

/**
 * Middleware ensuring user has at least one of the required platform roles.
 * Admins always satisfy moderator and writer permissions.
 * 
 * @param  {...string} allowedRoles - e.g. "moderator", "admin"
 */
function requirePlatformRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required." });
    }

    // Platform Admins always possess all moderation privileges
    if (isPlatformAdmin(req.user)) {
      return next();
    }

    const userRole = req.user.role || "writer";
    if (allowedRoles.includes(userRole)) {
      return next();
    }

    return res.status(403).json({
      error: "Access denied. Editorial moderation privileges required."
    });
  };
}

/**
 * Middleware ensuring user has at least the required organization role in the target organization.
 * Hierarchy: OWNER > EDITOR > WRITER.
 * 
 * @param {string} minRole - "WRITER", "EDITOR", or "OWNER"
 * @param {Object} options - { allowSuspended: boolean }
 */
function requireOrgRole(minRole = ORGANIZATION_ROLES.WRITER, options = {}) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required." });
    }

    const orgId =
      req.params.id ||
      req.params.orgId ||
      req.body.organizationId ||
      req.query.org ||
      req.query.organizationId;

    if (!orgId) {
      return res.status(400).json({ error: "Organization identifier is required." });
    }

    try {
      const org = await Organization.findById(orgId);
      if (!org) {
        return res.status(404).json({ error: "Organization not found." });
      }

      // Check suspension unless explicitly allowed (e.g. read-only inspections)
      if (org.status === ORGANIZATION_STATUSES.SUSPENDED && !options.allowSuspended) {
        return res.status(403).json({
          error: "This organization is suspended. Publishing and administrative actions are locked."
        });
      }

      const userId = req.user.id || req.user._id;
      const membership = await OrganizationMembership.findOne({
        organizationId: org._id,
        userId,
        status: MEMBERSHIP_STATUSES.ACTIVE
      });

      if (!membership) {
        return res.status(403).json({
          error: "Access denied. You do not hold an active membership in this organization."
        });
      }

      if (!hasMinOrgRole(membership.role, minRole)) {
        return res.status(403).json({
          error: `Access denied. Minimum role of ${minRole} required in this organization.`
        });
      }

      req.organization = org;
      req.orgMembership = membership;
      next();
    } catch (err) {
      console.error("requireOrgRole error:", err);
      return res.status(500).json({ error: "Organization authorization check failed." });
    }
  };
}

module.exports = {
  requirePlatformRole,
  requireOrgRole
};
