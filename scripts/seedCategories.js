// scripts/seedCategories.js

/**
 * 8bloggen - Controlled Category Seed Utility
 * 
 * Default mode is ALWAYS DRY RUN.
 * To execute against a database: node scripts/seedCategories.js --execute
 */

const path = require("path");
const serverDir = path.join(__dirname, "../server");

// Resolve dependencies from server/node_modules if running from workspace root
try {
  require("dotenv").config({ path: path.join(serverDir, ".env") });
} catch {
  try {
    require(path.join(serverDir, "node_modules/dotenv")).config({ path: path.join(serverDir, ".env") });
  } catch {}
}

let mongoose;
try {
  mongoose = require("mongoose");
} catch {
  mongoose = require(path.join(serverDir, "node_modules/mongoose"));
}
const Category = require("../server/models/Category");
const { CONTROLLED_CATEGORIES } = require("../server/domain/categoryKeys");

async function seedCategories(options = {}) {
  const isExecute = options.execute === true;
  const isDryRun = !isExecute;

  console.log("=================================================");
  console.log("8bloggen - Controlled Category Seed Utility");
  console.log(`Mode: ${isDryRun ? "DRY RUN (no database writes)" : "EXECUTE (applying changes)"}`);
  console.log("=================================================");

  const report = {
    totalControlled: CONTROLLED_CATEGORIES.length,
    toUpsert: [],
    mode: isDryRun ? "DRY_RUN" : "EXECUTE",
    executed: false
  };

  for (const cat of CONTROLLED_CATEGORIES) {
    report.toUpsert.push({
      key: cat.key,
      name: cat.name,
      slug: cat.slug,
      displayOrder: cat.displayOrder,
      metaTitle: cat.seo.metaTitle
    });
    console.log(`[${isDryRun ? "WOULD SEED" : "SEEDING"}] (${cat.displayOrder}) ${cat.name} [key: ${cat.key}, slug: ${cat.slug}]`);
  }

  if (isDryRun) {
    console.log("\n[DRY RUN SUMMARY]");
    console.log(`Found ${CONTROLLED_CATEGORIES.length} controlled categories.`);
    console.log("No database operations performed. Pass --execute to apply changes.");
    return report;
  }

  // Execution mode
  const mongoUri = process.env.MONGO_URI || "mongodb://localhost:27017/8bloggen";
  if (process.env.NODE_ENV === "production" && !options.confirmProduction) {
    throw new Error("ABORTED: Cannot seed in production without explicit confirmation flag (--confirm-production).");
  }

  await mongoose.connect(mongoUri);
  console.log("Connected to MongoDB:", mongoUri);

  try {
    for (const cat of CONTROLLED_CATEGORIES) {
      await Category.findOneAndUpdate(
        { key: cat.key },
        {
          $set: {
            name: cat.name,
            slug: cat.slug,
            description: cat.description,
            displayOrder: cat.displayOrder,
            seo: cat.seo,
            isActive: true
          }
        },
        { upsert: true, new: true, runValidators: true }
      );
    }
    console.log(`Successfully seeded/updated all ${CONTROLLED_CATEGORIES.length} categories.`);
    report.executed = true;
    return report;
  } finally {
    await mongoose.disconnect();
  }
}

// CLI execution
if (require.main === module) {
  const args = process.argv.slice(2);
  const execute = args.includes("--execute");
  const confirmProduction = args.includes("--confirm-production");

  seedCategories({ execute, confirmProduction })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Seed error:", err.message);
      process.exit(1);
    });
}

module.exports = { seedCategories };
