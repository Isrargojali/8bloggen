// server/routes/adminPlans.js

const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const { requirePlatformRole } = require("../middleware/roleMiddleware");
const Plan = require("../models/Plan");
const Subscription = require("../models/Subscription");
const quotaService = require("../modules/quota/quota.service");
const { ALL_PLAN_TYPES } = require("../domain/planTypes");

// Enforce admin authorization across all plan administration endpoints
router.use(authMiddleware);
router.use(requirePlatformRole("admin"));

/**
 * GET /api/admin/plans
 * List all plans including active and deactivated plans (Part 16 & 17)
 */
router.get("/", async (req, res) => {
  try {
    const plans = await Plan.find({}).sort({ type: 1, displayOrder: 1, createdAt: -1 });
    res.json({ plans });
  } catch (err) {
    console.error("Admin list plans error:", err);
    res.status(500).json({ error: "Failed to list plans." });
  }
});

/**
 * POST /api/admin/plans
 * Create a new configurable plan (Part 2 & 4)
 */
router.post("/", async (req, res) => {
  try {
    const {
      name,
      slug,
      type,
      price = 0,
      currency = "PKR",
      billingPeriod = "MONTHLY",
      limits = {},
      features = [],
      displayOrder = 0
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Plan name is required." });
    }
    if (!slug || !slug.trim()) {
      return res.status(400).json({ error: "Plan slug is required." });
    }
    if (!ALL_PLAN_TYPES.includes(type)) {
      return res.status(400).json({ error: `Invalid plan type '${type}'. Allowed: ${ALL_PLAN_TYPES.join(", ")}` });
    }

    const cleanSlug = slug.toLowerCase().trim().replace(/[^a-z0-9-]/g, "-");
    const existing = await Plan.findOne({ slug: cleanSlug });
    if (existing) {
      return res.status(400).json({ error: `Plan with slug '${cleanSlug}' already exists.` });
    }

    const plan = new Plan({
      name: name.trim(),
      slug: cleanSlug,
      type,
      price: Number(price) || 0,
      currency: currency.toUpperCase().trim() || "PKR",
      billingPeriod,
      limits: {
        publishedArticles: limits.publishedArticles !== undefined ? Number(limits.publishedArticles) : 1,
        articlesPerMonth: limits.articlesPerMonth !== undefined ? Number(limits.articlesPerMonth) : 5,
        imagesPerArticle: limits.imagesPerArticle !== undefined ? Number(limits.imagesPerArticle) : 3,
        totalStorageBytes: limits.totalStorageBytes !== undefined ? Number(limits.totalStorageBytes) : 104857600,
        organizationSeats: type === "ORGANIZATION" ? (limits.organizationSeats !== undefined ? Number(limits.organizationSeats) : 5) : null
      },
      features: Array.isArray(features) ? features : [],
      displayOrder: Number(displayOrder) || 0,
      isActive: true
    });

    await plan.save();
    res.status(201).json({ message: "Plan created successfully.", plan });
  } catch (err) {
    console.error("Create plan error:", err);
    res.status(500).json({ error: err.message || "Failed to create plan." });
  }
});

/**
 * PATCH /api/admin/plans/:id
 * Modify plan metadata or limits (Part 16 & 35)
 */
router.patch("/:id", async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.id);
    if (!plan) {
      return res.status(404).json({ error: "Plan not found." });
    }

    const { name, price, currency, billingPeriod, limits, features, displayOrder } = req.body;

    if (name && typeof name === "string") plan.name = name.trim();
    if (price !== undefined) plan.price = Number(price);
    if (currency) plan.currency = currency.toUpperCase().trim();
    if (billingPeriod) plan.billingPeriod = billingPeriod;
    if (displayOrder !== undefined) plan.displayOrder = Number(displayOrder);
    if (Array.isArray(features)) plan.features = features;

    if (limits && typeof limits === "object") {
      if (limits.publishedArticles !== undefined) plan.limits.publishedArticles = Number(limits.publishedArticles);
      if (limits.articlesPerMonth !== undefined) plan.limits.articlesPerMonth = Number(limits.articlesPerMonth);
      if (limits.imagesPerArticle !== undefined) plan.limits.imagesPerArticle = Number(limits.imagesPerArticle);
      if (limits.totalStorageBytes !== undefined) plan.limits.totalStorageBytes = Number(limits.totalStorageBytes);
      if (plan.type === "ORGANIZATION" && limits.organizationSeats !== undefined) {
        plan.limits.organizationSeats = Number(limits.organizationSeats);
      }
    }

    await plan.save();
    res.json({ message: "Plan updated successfully.", plan });
  } catch (err) {
    console.error("Update plan error:", err);
    res.status(500).json({ error: err.message || "Failed to update plan." });
  }
});

/**
 * POST /api/admin/plans/:id/deactivate
 * Deactivate a plan (Part 16 & 34: does not destroy active subscriber access)
 */
router.post("/:id/deactivate", async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.id);
    if (!plan) {
      return res.status(404).json({ error: "Plan not found." });
    }

    plan.isActive = false;
    await plan.save();

    res.json({ message: "Plan deactivated. Existing subscribers retain access.", plan });
  } catch (err) {
    console.error("Deactivate plan error:", err);
    res.status(500).json({ error: "Failed to deactivate plan." });
  }
});

/**
 * POST /api/admin/plans/:id/activate
 * Re-activate a deactivated plan
 */
router.post("/:id/activate", async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.id);
    if (!plan) {
      return res.status(404).json({ error: "Plan not found." });
    }

    plan.isActive = true;
    await plan.save();

    res.json({ message: "Plan activated.", plan });
  } catch (err) {
    console.error("Activate plan error:", err);
    res.status(500).json({ error: "Failed to activate plan." });
  }
});

/**
 * POST /api/admin/subscriptions/assign-plan
 * Manually assign a plan to a user or organization with audit logging (Part 28 & 30)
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

module.exports = router;
