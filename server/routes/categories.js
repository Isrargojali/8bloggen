// server/routes/categories.js

const express = require("express");
const router = express.Router();
const Category = require("../models/Category");
const { CONTROLLED_CATEGORIES } = require("../domain/categoryKeys");

/**
 * GET /api/categories
 * Public, read-only endpoint returning the six controlled categories for Gilgit-Baltistan
 * sorted in ascending displayOrder.
 */
router.get("/", async (req, res) => {
  try {
    let categories = await Category.find({ isActive: true })
      .sort({ displayOrder: 1 })
      .select("_id key name slug description displayOrder");

    // In development or test environments, ensure the six categories exist
    if (!categories || categories.length === 0) {
      if (process.env.NODE_ENV !== "production") {
        for (const cat of CONTROLLED_CATEGORIES) {
          await Category.findOneAndUpdate(
            { key: cat.key },
            {
              $setOnInsert: {
                name: cat.name,
                slug: cat.slug,
                description: cat.description,
                displayOrder: cat.displayOrder,
                seo: cat.seo,
                isActive: true
              }
            },
            { upsert: true, new: true }
          );
        }
        categories = await Category.find({ isActive: true })
          .sort({ displayOrder: 1 })
          .select("_id key name slug description displayOrder");
      }
    }

    return res.json({ categories: categories || [] });
  } catch (err) {
    console.error("Error fetching categories:", err);
    return res.status(500).json({ error: "Failed to fetch categories." });
  }
});

module.exports = router;
