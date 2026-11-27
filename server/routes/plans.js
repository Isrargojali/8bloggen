// server/routes/plans.js

const express = require("express");
const router = express.Router();
const Plan = require("../models/Plan");
const quotaService = require("../modules/quota/quota.service");

/**
 * GET /api/plans
 * List active plans available for personal or organization contexts (Part 14)
 */
router.get("/", async (req, res) => {
  try {
    const { type } = req.query;
    const filter = { isActive: true };

    if (type) {
      filter.type = type.toUpperCase();
    }

    let plans = await Plan.find(filter).sort({ displayOrder: 1, price: 1 });

    // If database has no plans yet (e.g. before initial seed), provide defaults
    if (!plans || plans.length === 0) {
      const defaultPersonal = await quotaService.getDefaultPlan("PERSONAL");
      const defaultOrg = await quotaService.getDefaultPlan("ORGANIZATION");
      plans = (!type || type.toUpperCase() === "PERSONAL")
        ? [defaultPersonal]
        : [defaultOrg];
      if (!type) plans = [defaultPersonal, defaultOrg];
    }

    res.json({
      plans: plans.map((p) => ({
        _id: p._id,
        name: p.name,
        slug: p.slug,
        type: p.type,
        price: p.price,
        currency: p.currency,
        billingPeriod: p.billingPeriod,
        limits: p.limits,
        features: p.features,
        isActive: p.isActive
      }))
    });
  } catch (err) {
    console.error("List plans error:", err);
    res.status(500).json({ error: "Failed to retrieve subscription plans." });
  }
});

module.exports = router;
