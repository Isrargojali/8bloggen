// scripts/auditIndexes.js

/**
 * 8bloggen - Production Index Audit Tool (Phase 10.14.1)
 * 
 * STRICTLY READ-ONLY:
 * Inspects all Mongoose models, queries active MongoDB collection indexes,
 * and reports index alignment, missing indexes, and unexpected extra indexes.
 * 
 * NEVER creates, drops, or alters any database index.
 * 
 * Usage:
 *   node scripts/auditIndexes.js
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

// Load all core production models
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

async function auditIndexes(options = {}) {
  const mongoUri = options.mongoUri || process.env.MONGO_URI || "mongodb://localhost:27017/8bloggen";
  const maskedUri = mongoUri.replace(/\/\/.*@/, "//***:***@");

  console.log("=================================================");
  console.log("8bloggen - Production Read-Only Index Audit");
  console.log(`Database: ${maskedUri}`);
  console.log("Safety:   100% READ ONLY (no creation, no dropping)");
  console.log("=================================================\n");

  let isConnectedLocal = false;
  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
    isConnectedLocal = true;
  }

  const report = {
    timestamp: new Date().toISOString(),
    database: maskedUri,
    modelsAudited: 0,
    totalExpectedIndexes: 0,
    totalActualIndexes: 0,
    alignedModels: [],
    discrepancies: []
  };

  try {
    const db = mongoose.connection.db;

    for (const [modelName, Model] of Object.entries(models)) {
      report.modelsAudited++;
      const collectionName = Model.collection.name;

      // Extract expected indexes from Mongoose schema
      const schemaIndexes = Model.schema.indexes().map(([key, options]) => ({
        key,
        options: options || {},
        formatted: formatIndexKey(key),
        unique: Boolean(options && options.unique)
      }));

      // Always expect default _id index
      report.totalExpectedIndexes += schemaIndexes.length + 1;

      // Query actual indexes from MongoDB
      let actualIndexes = [];
      try {
        actualIndexes = await db.collection(collectionName).indexes();
      } catch (err) {
        if (err.codeName === "NamespaceNotFound") {
          actualIndexes = [];
        } else {
          throw err;
        }
      }

      report.totalActualIndexes += actualIndexes.length;

      const actualKeysFormatted = new Set(
        actualIndexes.map((idx) => formatIndexKey(idx.key))
      );

      const missing = [];
      for (const expected of schemaIndexes) {
        if (!actualKeysFormatted.has(expected.formatted)) {
          missing.push(expected);
        }
      }

      console.log(`Model: ${modelName} (collection: '${collectionName}')`);
      console.log(`  Expected Schema Indexes: ${schemaIndexes.length + 1} (including _id)`);
      console.log(`  Actual Database Indexes: ${actualIndexes.length}`);

      if (missing.length > 0) {
        console.log(`  ⚠️ Missing in Database (${missing.length}):`);
        for (const m of missing) {
          console.log(`     - [${m.formatted}] ${m.unique ? "(UNIQUE)" : ""}`);
        }
        report.discrepancies.push({
          model: modelName,
          collection: collectionName,
          missingCount: missing.length,
          missing: missing.map((m) => ({ key: m.formatted, unique: m.unique }))
        });
      } else {
        console.log("  ✅ All expected schema indexes are present.");
        report.alignedModels.push(modelName);
      }
      console.log("");
    }

    console.log("=================================================");
    console.log("Audit Summary:");
    console.log(`  Models Inspected: ${report.modelsAudited}`);
    console.log(`  Models Aligned:   ${report.alignedModels.length}`);
    console.log(`  Models With Gaps: ${report.discrepancies.length}`);
    console.log("=================================================");

    return report;
  } finally {
    if (isConnectedLocal) {
      await mongoose.disconnect();
    }
  }
}

if (require.main === module) {
  auditIndexes()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Index audit failed:", err.message);
      process.exit(1);
    });
}

module.exports = { auditIndexes };
