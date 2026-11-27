// server/routes/adminOrganizations.js

const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const { requirePlatformRole } = require("../middleware/roleMiddleware");
const organizationService = require("../services/organizationService");

// All admin organization routes require platform admin authentication
router.use(authMiddleware);
router.use(requirePlatformRole("admin"));

/**
 * GET /api/admin/organizations
 * List all organizations with filtering and pagination
 */
router.get("/", async (req, res) => {
  try {
    const result = await organizationService.listAdminOrganizations(req.query);
    res.json(result);
  } catch (err) {
    console.error("Admin list organizations error:", err);
    res.status(500).json({ error: "Failed to list organizations." });
  }
});

/**
 * GET /api/admin/organizations/:id
 * Inspect detailed organization record
 */
router.get("/:id", async (req, res) => {
  try {
    const result = await organizationService.getOrganizationById(req.params.id, req.user.id, true);
    const members = await organizationService.getMembers(req.params.id);
    res.json({
      organization: result.organization,
      memberCount: result.memberCount,
      members
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.message });
  }
});

/**
 * POST /api/admin/organizations/:id/verify
 * Approve organization verification
 */
router.post("/:id/verify", async (req, res) => {
  try {
    const org = await organizationService.adminVerify(req.params.id, req.user);
    res.json({
      message: "Organization verified successfully.",
      organization: org
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.message });
  }
});

/**
 * POST /api/admin/organizations/:id/reject-verification
 * Reject organization verification request
 */
router.post("/:id/reject-verification", async (req, res) => {
  try {
    const org = await organizationService.adminRejectVerification(
      req.params.id,
      req.body.reason,
      req.user
    );
    res.json({
      message: "Organization verification rejected.",
      organization: org
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.message });
  }
});

/**
 * POST /api/admin/organizations/:id/suspend
 * Suspend an organization
 */
router.post("/:id/suspend", async (req, res) => {
  try {
    const org = await organizationService.adminSuspend(
      req.params.id,
      req.body.reason,
      req.user
    );
    res.json({
      message: "Organization suspended.",
      organization: org
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.message });
  }
});

/**
 * POST /api/admin/organizations/:id/restore
 * Restore a suspended organization
 */
router.post("/:id/restore", async (req, res) => {
  try {
    const org = await organizationService.adminRestore(req.params.id, req.user);
    res.json({
      message: "Organization restored to active status.",
      organization: org
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.message });
  }
});

module.exports = router;
