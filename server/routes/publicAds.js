// server/routes/publicAds.js

const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const rateLimit = require("express-rate-limit");
const adSelectionService = require("../modules/advertising/adSelection.service");
const adAnalyticsService = require("../modules/advertising/adAnalytics.service");

// Dedicated rate limiting for impression logging:
// Allows 120 impressions/min per IP (ample for normal reading across multiple tabs/pages, blocks bot abuse)
const adImpressionLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { recorded: false, error: "Too many impression requests. Rate limit exceeded." }
});

// =========================================================================
// PUBLIC AD INVENTORY SELECTION
// =========================================================================

router.get("/", async (req, res) => {
  try {
    const { placement, category, articleId, exclude } = req.query;
    const excludeCreativeIds = exclude ? exclude.split(",").map((s) => s.trim()) : [];

    const result = await adSelectionService.selectAd({
      placement,
      category,
      articleId,
      excludeCreativeIds
    });

    // Short-lived client caching recommendation (30 seconds)
    res.set("Cache-Control", "public, max-age=30");
    res.json(result);
  } catch (err) {
    // Ad selection failure must never break public reference pages
    res.status(200).json({ ad: null });
  }
});

// =========================================================================
// IMPRESSION EVENT
// =========================================================================

router.post("/:creativeId/impression", adImpressionLimiter, async (req, res) => {
  try {
    const { creativeId } = req.params;
    const { placement, articleId, categoryId } = req.body || {};

    if (!creativeId || !mongoose.isValidObjectId(creativeId)) {
      return res.status(400).json({ recorded: false, error: "Invalid creative identifier." });
    }

    await adAnalyticsService.recordImpression({
      creativeId,
      placement,
      articleId,
      categoryId
    });

    res.json({ recorded: true });
  } catch (err) {
    // Fail safely with 200/400 without crashing client
    res.status(200).json({ recorded: false });
  }
});

// =========================================================================
// CLICK REDIRECT (CONTROLLED APPROVED DESTINATION ONLY)
// =========================================================================

router.get("/:creativeId/click", async (req, res) => {
  try {
    const { creativeId } = req.params;
    const { placement, articleId } = req.query;

    if (!creativeId || !mongoose.isValidObjectId(creativeId)) {
      return res.redirect(302, "/");
    }

    const destinationUrl = await adAnalyticsService.recordClickAndGetDestination({
      creativeId,
      placement,
      articleId
    });

    // Never cache redirect responses
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.redirect(302, destinationUrl);
  } catch (err) {
    // If invalid or inactive, redirect safely to home without crashing
    res.redirect(302, "/");
  }
});

module.exports = router;
