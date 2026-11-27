// server/scripts/seedPlans.js

/**
 * Plan Seeding Utility (Phase 8 Part 33 & 53)
 * 
 * Safely seeds minimal default plans (Personal Free and Organization Pilot)
 * for testing and local/pilot environments.
 * 
 * DEFAULT IS --dry-run. Changes are ONLY committed when explicitly invoked with --apply.
 * In PRODUCTION environment, writes are strictly blocked.
 * 
 * Usage:
 *   node server/scripts/seedPlans.js             # Dry run (default)
 *   node server/scripts/seedPlans.js --dry-run   # Explicit dry run
 *   node server/scripts/seedPlans.js --apply     # Execute seeding
 */

const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const Plan = require("../models/Plan");
const { PLAN_TYPES } = require("../domain/planTypes");
const { PLAN_FEATURES } = require("../domain/planFeatures");

const INITIAL_PLANS = [
  {
    name: "Personal Free",
    slug: "personal-free",
    type: PLAN_TYPES.PERSONAL,
    price: 0,
    currency: "PKR",
    billingPeriod: "MONTHLY",
    limits: {
      publishedArticles: 1,
      articlesPerMonth: 1,
      imagesPerArticle: 3,
      totalStorageBytes: 100 * 1024 * 1024, // 100 MB
      organizationSeats: null
    },
    features: [PLAN_FEATURES.BASIC_PUBLISHING],
    isActive: true,
    displayOrder: 1
  },
  {
    name: "Organization Pilot",
    slug: "organization-pilot",
    type: PLAN_TYPES.ORGANIZATION,
    price: 0,
    currency: "PKR",
    billingPeriod: "MONTHLY",
    limits: {
      publishedArticles: 10,
      articlesPerMonth: 10,
      imagesPerArticle: 8,
      totalStorageBytes: 1024 * 1024 * 1024, // 1 GB
      organizationSeats: 5
    },
    features: [PLAN_FEATURES.ORGANIZATION_PUBLISHING, PLAN_FEATURES.ADVANCED_MEDIA],
    isActive: true,
    displayOrder: 2
  }
];

async function seedPlans(options = { dryRun: true }) {
  const isDryRun = options.dryRun !== false;

  console.log("==========================================================");
  console.log("8bloggen Phase 8 — Plan Seeding Utility");
  console.log(`Mode: ${isDryRun ? "DRY RUN (No database writes)" : "EXECUTE"}`);
  console.log("==========================================================\n");

  if (process.env.NODE_ENV === "production" && !isDryRun) {
    if (!options.confirmProduction) {
      console.error("FATAL: Seeding plans in production requires explicit confirmation flag (--confirm-production).");
      process.exit(1);
    }
  }

  // Connect to MongoDB
  let didConnectLocally = false;
  if (mongoose.connection.readyState !== 1 && process.env.MONGO_URI) {
    try {
      await mongoose.connect(process.env.MONGO_URI);
      didConnectLocally = true;
      console.log("Connected to MongoDB.\n");
    } catch (err) {
      console.error("Failed to connect to MongoDB:", err.message);
      if (!isDryRun) process.exit(1);
    }
  }

  const results = [];

  for (const planDef of INITIAL_PLANS) {
    console.log(`- Plan Candidate: "${planDef.name}" (${planDef.slug})`);
    console.log(`  Type: ${planDef.type}`);
    console.log(`  Limits: Articles=${planDef.limits.publishedArticles}, Images/Article=${planDef.limits.imagesPerArticle}, Storage=${planDef.limits.totalStorageBytes / (1024 * 1024)}MB, Seats=${planDef.limits.organizationSeats || "N/A"}`);
    console.log(`  Features: ${planDef.features.join(", ")}`);

    if (isDryRun) {
      console.log("  Action: [DRY-RUN] Would create or verify plan.\n");
      results.push({ plan: planDef.slug, action: "WOULD_UPSERT" });
    } else {
      const existing = await Plan.findOne({ slug: planDef.slug });
      if (existing) {
        console.log(`  Action: Plan already exists (ID: ${existing._id}). Skipping upsert.\n`);
        results.push({ plan: planDef.slug, action: "EXISTS", id: existing._id });
      } else {
        const created = await Plan.create(planDef);
        console.log(`  Action: Successfully created plan (ID: ${created._id}).\n`);
        results.push({ plan: planDef.slug, action: "CREATED", id: created._id });
      }
    }
  }

  console.log("----------------------------------------------------------");
  console.log(`Seeding summary: ${results.length} plan(s) processed in mode: ${isDryRun ? "DRY-RUN" : "EXECUTE"}`);
  console.log("----------------------------------------------------------\n");

  if (didConnectLocally) {
    await mongoose.disconnect();
  }

  return results;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const isApply = args.includes("--apply") || args.includes("--execute");
  const isDryRun = !isApply || args.includes("--dry-run");
  const confirmProduction = args.includes("--confirm-production");

  seedPlans({ dryRun: isDryRun, confirmProduction })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Seed error:", err);
      process.exit(1);
    });
}

module.exports = { seedPlans, INITIAL_PLANS };
