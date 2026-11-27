// server/routes/adminAdvertising.js

const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const { requirePlatformRole } = require("../middleware/roleMiddleware");
const advertisingService = require("../modules/advertising/advertising.service");
const adAnalyticsService = require("../modules/advertising/adAnalytics.service");

// All routes in this file are restricted to platform admin
router.use(authMiddleware);
router.use(requirePlatformRole("admin"));

// =========================================================================
// SUMMARY & ANALYTICS
// =========================================================================

router.get("/summary", async (req, res) => {
  try {
    const summary = await adAnalyticsService.getSummary();
    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: { message: err.message } });
  }
});

router.get("/campaigns/:id/analytics", async (req, res) => {
  try {
    const analytics = await adAnalyticsService.getCampaignAnalytics(req.params.id);
    res.json({ analytics });
  } catch (err) {
    res.status(err.message.includes("not found") ? 404 : 500).json({ error: { message: err.message } });
  }
});

// =========================================================================
// ADVERTISERS
// =========================================================================

router.get("/advertisers", async (req, res) => {
  try {
    const result = await advertisingService.listAdvertisers(req.query);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: { message: err.message } });
  }
});

router.post("/advertisers", async (req, res) => {
  try {
    const advertiser = await advertisingService.createAdvertiser({
      ...req.body,
      userId: req.user._id
    });
    res.status(201).json({ advertiser });
  } catch (err) {
    res.status(400).json({ error: { message: err.message } });
  }
});

router.get("/advertisers/:id", async (req, res) => {
  try {
    const advertiser = await advertisingService.getAdvertiserById(req.params.id);
    res.json({ advertiser });
  } catch (err) {
    res.status(404).json({ error: { message: err.message } });
  }
});

router.patch("/advertisers/:id", async (req, res) => {
  try {
    const advertiser = await advertisingService.updateAdvertiser(req.params.id, req.body);
    res.json({ advertiser });
  } catch (err) {
    res.status(400).json({ error: { message: err.message } });
  }
});

// =========================================================================
// CAMPAIGNS
// =========================================================================

router.get("/campaigns", async (req, res) => {
  try {
    const result = await advertisingService.listCampaigns(req.query);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: { message: err.message } });
  }
});

router.post("/campaigns", async (req, res) => {
  try {
    const campaign = await advertisingService.createCampaign({
      ...req.body,
      userId: req.user._id
    });
    res.status(201).json({ campaign });
  } catch (err) {
    res.status(400).json({ error: { message: err.message, errors: err.errors } });
  }
});

router.get("/campaigns/:id", async (req, res) => {
  try {
    const campaign = await advertisingService.getCampaignById(req.params.id);
    res.json({ campaign });
  } catch (err) {
    res.status(404).json({ error: { message: err.message } });
  }
});

router.patch("/campaigns/:id", async (req, res) => {
  try {
    const campaign = await advertisingService.updateCampaign(req.params.id, req.body);
    res.json({ campaign });
  } catch (err) {
    res.status(400).json({ error: { message: err.message, errors: err.errors } });
  }
});

router.post("/campaigns/:id/activate", async (req, res) => {
  try {
    const campaign = await advertisingService.activateCampaign(req.params.id);
    res.json({ campaign });
  } catch (err) {
    res.status(400).json({ error: { message: err.message } });
  }
});

router.post("/campaigns/:id/pause", async (req, res) => {
  try {
    const campaign = await advertisingService.pauseCampaign(req.params.id);
    res.json({ campaign });
  } catch (err) {
    res.status(400).json({ error: { message: err.message } });
  }
});

router.post("/campaigns/:id/cancel", async (req, res) => {
  try {
    const campaign = await advertisingService.cancelCampaign(req.params.id);
    res.json({ campaign });
  } catch (err) {
    res.status(400).json({ error: { message: err.message } });
  }
});

// =========================================================================
// CREATIVES
// =========================================================================

router.get("/campaigns/:id/creatives", async (req, res) => {
  try {
    const creatives = await advertisingService.listCreativesByCampaign(req.params.id);
    res.json({ creatives });
  } catch (err) {
    res.status(500).json({ error: { message: err.message } });
  }
});

router.post("/campaigns/:id/creatives", async (req, res) => {
  try {
    const creative = await advertisingService.createCreative({
      ...req.body,
      campaignId: req.params.id
    });
    res.status(201).json({ creative });
  } catch (err) {
    res.status(400).json({ error: { message: err.message, errors: err.errors } });
  }
});

router.patch("/creatives/:id", async (req, res) => {
  try {
    const creative = await advertisingService.updateCreative(req.params.id, req.body);
    res.json({ creative });
  } catch (err) {
    res.status(400).json({ error: { message: err.message, errors: err.errors } });
  }
});

module.exports = router;
