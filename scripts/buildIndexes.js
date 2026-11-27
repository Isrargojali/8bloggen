// scripts/buildIndexes.js

/**
 * 8bloggen - Production Controlled Index Builder Utility (Phase 10.14.1)
 * 
 * DEFAULT MODE IS DRY RUN.
 * To execute:
 *   node scripts/buildIndexes.js --execute
 * In production:
 *   node scripts/buildIndexes.js --execute --confirm-production
 */

const path = require("path");
const serverDir = path.join(__dirname, "../server");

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

const models = {
  User: require("../server/models/User"),
  Category: require("../server/models/Category"),
  Article: require("../server/models/Article"),
  ArticleRevision: require("../server/models/ArticleRevision"),
  Organization: require("../server/models/Organization"),
  OrganizationMembership: require("../server/models/OrganizationMembership"),
  Plan: require("../server/models/Plan"),
  Subscription: require("../server/models/Subscription"),
  ContactMessage: require("../server/models/ContactMessage"),
  MediaAsset: require("../server/models/MediaAsset"),
  ModerationEvent: require("../server/models/ModerationEvent"),
  Advertiser: require("../server/models/Advertiser"),
  AdCampaign: require("../server/models/AdCampaign"),
  AdCreative: require("../server/models/AdCreative"),
  AdImpression: require("../server/models/AdImpression"),
  AdClick: require("../server/models/AdClick"),
  TrustEvent: require("../server/models/TrustEvent"),
  VerificationEvent: require("../server/models/VerificationEvent"),
  Blog: require("../server/models/Blog")
};

function formatIndexKey(keyObj) {
  return Object.entries(keyObj)
    .map(([field, dir]) => `${field}:${dir}`)
    .join(", ");
}

async function buildIndexes(options = {}) {
  const isExecute = options.execute === true;
  const isDryRun = !isExecute;
  const mongoUri = options.mongoUri || process.env.MONGO_URI || "mongodb://localhost:27017/8bloggen";
  const isProduction = process.env.NODE_ENV === "production";

  console.log("=================================================");
  console.log("8bloggen - Controlled Index Builder Utility");
  console.log(`Mode:       ${isDryRun ? "DRY RUN (no modifications written)" : "EXECUTE (building indexes)"}`);
  console.log(`Database:   ${mongoUri.replace(/\/\/.*@/, "//***:***@")}`);
  console.log("=================================================\n");

  if (!isDryRun && isProduction && !options.confirmProduction) {
    throw new Error("ABORTED: Index building in production requires explicit confirmation flag (--confirm-production).");
  }

  const report = {
    mode: isDryRun ? "DRY_RUN" : "EXECUTE",
    totalModels: Object.keys(models).length,
    indexesToCreate: [],
    created: []
  };

  for (const [modelName, Model] of Object.entries(models)) {
    const schemaIndexes = Model.schema.indexes().map(([key, opts]) => ({
      model: modelName,
      collection: Model.collection.name,
      formatted: formatIndexKey(key),
      unique: Boolean(opts && opts.unique)
    }));

    for (const idx of schemaIndexes) {
      report.indexesToCreate.push(idx);
      console.log(`[${isDryRun ? "WOULD BUILD" : "BUILDING"}] ${idx.model} -> [${idx.formatted}] ${idx.unique ? "(UNIQUE)" : ""}`);
    }
  }

  if (isDryRun) {
    console.log("\n[DRY RUN SUMMARY]");
    console.log(`Total indexes to build: ${report.indexesToCreate.length}`);
    console.log("No database operations performed. Pass --execute to apply changes.");
    return report;
  }

  let isConnectedLocal = false;
  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(mongoUri);
    isConnectedLocal = true;
  }

  try {
    for (const [modelName, Model] of Object.entries(models)) {
      console.log(`Building indexes for ${modelName}...`);
      await Model.createIndexes();
      report.created.push(modelName);
    }
    console.log("\n✅ Successfully built all schema indexes across all collections.");
    return report;
  } finally {
    if (isConnectedLocal) {
      await mongoose.disconnect();
    }
  }
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const execute = args.includes("--execute");
  const confirmProduction = args.includes("--confirm-production");

  buildIndexes({ execute, confirmProduction })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Index build error:", err.message);
      process.exit(1);
    });
}

module.exports = { buildIndexes };
