// server/routes/adminSubscriptions.js

const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const { requirePlatformRole } = require("../middleware/roleMiddleware");
const quotaService = require("../modules/quota/quota.service");
const SubscriptionEvent = require("../models/SubscriptionEvent");

router.use(authMiddleware);
router.use(requirePlatformRole("admin"));

/**
 * POST /api/admin/subscriptions/assign-plan
 * Manually assign a plan to a user or organization with immutable audit trail (Part 28 & 30)
 */
router.post("/assign-plan", async (req, res) => {
  try {
    const { entityType, entityId, planId, reason } = req.body;
    if (!entityType || !entityId || !planId) {
      return res.status(400).json({ error: "entityType, entityId, and planId are required." });
    }

    const result = await quotaService.assignPlan({
      entityType: entityType.toUpperCase(),
      entityId,
      planId,
      actorUserId: req.user.id || req.user._id,
      reason: reason || "Admin manual plan assignment"
    });

    res.json({
      message: "Plan assigned successfully.",
      ...result
    });
  } catch (err) {
    console.error("Admin assign plan error:", err);
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ error: err.message || "Failed to assign plan." });
  }
});

/**
 * GET /api/admin/subscriptions/events
 * Inspect immutable audit history of plan modifications and assignments (Part 29)
 */
router.get("/events", async (req, res) => {
  try {
    const { entityType, entityId, limit = 50 } = req.query;
    const filter = {};
    if (entityType) filter.entityType = entityType.toUpperCase();
    if (entityId) filter.entityId = entityId;

    const events = await SubscriptionEvent.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(100, parseInt(limit, 10) || 50))
      .populate("actorUserId", "name email")
      .populate("previousPlanId", "name slug")
      .populate("newPlanId", "name slug");

    res.json({ events });
  } catch (err) {
    console.error("Admin fetch subscription events error:", err);
    res.status(500).json({ error: "Failed to retrieve subscription events." });
  }
});

module.exports = router;
