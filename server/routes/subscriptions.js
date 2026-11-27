// server/routes/subscriptions.js

const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const quotaService = require("../modules/quota/quota.service");

/**
 * GET /api/subscriptions/me
 * Retrieve the current contributor's subscription and assigned plan (Part 14)
 */
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const subscription = await quotaService.getSubscription("USER", userId);

    res.json({
      subscription
    });
  } catch (err) {
    console.error("Get personal subscription error:", err);
    res.status(500).json({ error: "Failed to retrieve subscription." });
  }
});

module.exports = router;
