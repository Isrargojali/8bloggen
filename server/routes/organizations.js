// server/routes/organizations.js

const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const { requireOrgRole } = require("../middleware/roleMiddleware");
const organizationService = require("../services/organizationService");
const { ORGANIZATION_ROLES } = require("../domain/organizationRoles");
const { isPlatformAdmin } = require("../utils/authUtils");

/**
 * POST /api/organizations
 * Authenticated user creates an organization (and becomes initial OWNER)
 */
router.post("/", authMiddleware, async (req, res) => {
  try {
    const result = await organizationService.createOrganization(req.body, req.user);
    res.status(201).json({
      message: "Organization created successfully.",
      organization: result.organization,
      membership: result.membership
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.message });
  }
});

/**
 * GET /api/organizations/mine
 * Get all active organizations the current user belongs to
 */
router.get("/mine", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const organizations = await organizationService.getMemberOrganizations(userId);
    res.json({ organizations });
  } catch (err) {
    console.error("Failed to load user organizations:", err);
    res.status(500).json({ error: "Failed to load organizations." });
  }
});

/**
 * GET /api/organizations/:id
 * Get single organization details (member or platform admin)
 */
router.get("/:id", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const isAdmin = isPlatformAdmin(req.user);
    const result = await organizationService.getOrganizationById(req.params.id, userId, isAdmin);
    res.json(result);
  } catch (err) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.message });
  }
});

/**
 * PATCH /api/organizations/:id
 * Update organization profile (OWNER only)
 */
router.patch("/:id", authMiddleware, requireOrgRole(ORGANIZATION_ROLES.OWNER), async (req, res) => {
  try {
    const updated = await organizationService.updateOrganization(req.params.id, req.body, req.user);
    res.json({
      message: "Organization profile updated successfully.",
      organization: updated
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.message });
  }
});

/**
 * PATCH /api/organizations/:id/logo
 * Update organization logo from MediaAsset (OWNER only - Part 27 & 40)
 */
router.patch(
  "/:id/logo",
  authMiddleware,
  requireOrgRole(ORGANIZATION_ROLES.OWNER),
  async (req, res) => {
    try {
      const mediaService = require("../modules/media/media.service");
      const { mediaId } = req.body;
      if (!mediaId) {
        return res.status(400).json({ error: "mediaId is required to set organization logo." });
      }

      const result = await mediaService.setOrganizationLogo({
        organizationId: req.params.id,
        mediaId,
        user: req.user
      });

      res.json({
        message: "Organization logo updated successfully.",
        ...result
      });
    } catch (err) {
      const statusCode = err.statusCode || 500;
      res.status(statusCode).json({ error: err.message });
    }
  }
);

/**
 * GET /api/organizations/:id/members
 * List all members of an organization (active members only)
 */
router.get(
  "/:id/members",
  authMiddleware,
  requireOrgRole(ORGANIZATION_ROLES.WRITER),
  async (req, res) => {
    try {
      const members = await organizationService.getMembers(req.params.id);
      res.json({ members });
    } catch (err) {
      const statusCode = err.statusCode || 500;
      res.status(statusCode).json({ error: err.message });
    }
  }
);

/**
 * POST /api/organizations/:id/members/invite
 * Invite or add a registered user to the team (OWNER only)
 */
router.post(
  "/:id/members/invite",
  authMiddleware,
  requireOrgRole(ORGANIZATION_ROLES.OWNER),
  async (req, res) => {
    try {
      const quotaService = require("../modules/quota/quota.service");
      const quotaCheck = await quotaService.canInviteMember(req.params.id);
      if (!quotaCheck.allowed) {
        return res.status(403).json({
          error: quotaCheck.message,
          code: quotaCheck.code,
          limit: quotaCheck.limit,
          used: quotaCheck.used
        });
      }

      const member = await organizationService.inviteMember(req.params.id, req.body, req.user);
      res.status(201).json({
        message: "Contributor added to organization team.",
        member
      });
    } catch (err) {
      const statusCode = err.statusCode || 500;
      res.status(statusCode).json({ error: err.message });
    }
  }
);

/**
 * PATCH /api/organizations/:id/members/:userId/role
 * Update a member's role (OWNER only, enforces last-owner constraint)
 */
router.patch(
  "/:id/members/:userId/role",
  authMiddleware,
  requireOrgRole(ORGANIZATION_ROLES.OWNER),
  async (req, res) => {
    try {
      const updated = await organizationService.updateMemberRole(
        req.params.id,
        req.params.userId,
        req.body.role,
        req.user
      );
      res.json({
        message: "Member role updated successfully.",
        membership: updated
      });
    } catch (err) {
      const statusCode = err.statusCode || 500;
      res.status(statusCode).json({ error: err.message });
    }
  }
);

/**
 * DELETE /api/organizations/:id/members/:userId
 * Remove a member from the organization (OWNER or self, enforces last-owner constraint)
 */
router.delete("/:id/members/:userId", authMiddleware, async (req, res) => {
  try {
    const actorId = (req.user.id || req.user._id).toString();
    const isSelf = req.params.userId.toString() === actorId;

    if (!isSelf) {
      // If not self, actor must be an active OWNER
      const OrganizationMembership = require("../models/OrganizationMembership");
      const actorMembership = await OrganizationMembership.findOne({
        organizationId: req.params.id,
        userId: actorId,
        status: "ACTIVE"
      });

      if (!actorMembership || actorMembership.role !== ORGANIZATION_ROLES.OWNER) {
        return res.status(403).json({
          error: "Access denied. Only organization Owners can remove other members."
        });
      }
    }

    const result = await organizationService.removeMember(
      req.params.id,
      req.params.userId,
      req.user
    );
    res.json(result);
  } catch (err) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.message });
  }
});

/**
 * GET /api/organizations/:id/subscription
 * Retrieve organization subscription and active plan (Part 15)
 */
router.get(
  "/:id/subscription",
  authMiddleware,
  requireOrgRole(ORGANIZATION_ROLES.OWNER),
  async (req, res) => {
    try {
      const quotaService = require("../modules/quota/quota.service");
      const subscription = await quotaService.getSubscription("ORGANIZATION", req.params.id);
      res.json({ subscription });
    } catch (err) {
      console.error("Get organization subscription error:", err);
      res.status(500).json({ error: "Failed to retrieve organization subscription." });
    }
  }
);

/**
 * GET /api/organizations/:id/usage
 * Real-time usage and quota metrics for organization workspace (Part 15 & 42)
 */
router.get(
  "/:id/usage",
  authMiddleware,
  requireOrgRole(ORGANIZATION_ROLES.WRITER),
  async (req, res) => {
    try {
      const quotaService = require("../modules/quota/quota.service");
      const snapshot = await quotaService.getOrganizationUsageSnapshot(req.params.id);
      res.json(snapshot);
    } catch (err) {
      console.error("Get organization usage error:", err);
      res.status(500).json({ error: "Failed to retrieve organization usage data." });
    }
  }
);

module.exports = router;
