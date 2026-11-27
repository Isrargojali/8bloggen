// server/routes/usage.js

const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const quotaService = require("../modules/quota/quota.service");

/**
 * GET /api/usage/me
 * Real-time usage metrics and quota snapshot for the authenticated contributor (Part 14 & 42)
 */
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const snapshot = await quotaService.getPersonalUsageSnapshot(userId);

    res.json(snapshot);
  } catch (err) {
    console.error("Get personal usage error:", err);
    res.status(500).json({ error: "Failed to retrieve usage data." });
  }
});

module.exports = router;
