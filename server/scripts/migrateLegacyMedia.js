// server/scripts/migrateLegacyMedia.js

/**
 * Legacy Media Migration Assessment & Dry-Run Utility (Phase 7 Part 43, 44, 45)
 * 
 * Safely inspects server/uploads/* and Blog records in MongoDB.
 * Reports candidate files, checksums, Blog associations, proposed storage keys,
 * and duplicate detections without writing or uploading any data.
 * 
 * Usage:
 *   node server/scripts/migrateLegacyMedia.js [--dry-run]
 */

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const Blog = require("../models/Blog");
const MediaAsset = require("../models/MediaAsset");
const { detectMagicBytesMime } = require("../modules/media/media.validator");

async function runMigrationAudit(options = { dryRun: true }) {
  const isDryRun = options.dryRun !== false;
  const uploadsDir = path.join(__dirname, "../uploads");

  console.log("==========================================================");
  console.log("8bloggen Phase 7 — Legacy Media Migration Assessment Tool");
  console.log(`Mode: ${isDryRun ? "DRY RUN (No changes will be written)" : "EXECUTE"}`);
  console.log(`Source Directory: ${uploadsDir}`);
  console.log("==========================================================\n");

  if (!fs.existsSync(uploadsDir)) {
    console.log("⚠️ Uploads directory does not exist. Nothing to inspect.");
    return { summary: { totalFiles: 0, proposed: 0, duplicates: 0, skipped: 0 }, items: [] };
  }

  const entries = await fs.promises.readdir(uploadsDir);
  const candidateFiles = entries.filter((name) => name !== ".gitkeep" && !name.startsWith("."));

  console.log(`Found ${candidateFiles.length} file(s) in server/uploads/\n`);

  // Connect to MongoDB if not already connected
  let didConnectLocally = false;
  if (mongoose.connection.readyState !== 1 && process.env.MONGO_URI) {
    try {
      await mongoose.connect(process.env.MONGO_URI);
      didConnectLocally = true;
      console.log("Connected to MongoDB for Blog reference resolution.\n");
    } catch (err) {
      console.warn("⚠️ MongoDB connection unavailable. Proceeding with file-system-only analysis.");
    }
  }

  const items = [];
  let proposedCount = 0;
  let duplicateCount = 0;
  let skippedCount = 0;

  for (const filename of candidateFiles) {
    const fullPath = path.join(uploadsDir, filename);
    const stats = await fs.promises.stat(fullPath);

    if (stats.isDirectory()) {
      skippedCount++;
      continue;
    }

    const buffer = await fs.promises.readFile(fullPath);
    const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
    const detectedMime = detectMagicBytesMime(buffer) || "application/octet-stream";

    // Query Blog references referencing this image
    let blogReferences = [];
    if (mongoose.connection.readyState === 1) {
      try {
        const blogs = await Blog.find({
          $or: [
            { image: { $regex: filename } },
            { image: `/uploads/${filename}` }
          ]
        }).select("_id title image");

        blogReferences = blogs.map((b) => ({
          _id: b._id.toString(),
          title: b.title
        }));
      } catch (e) {
        // Safe skip
      }
    }

    // Idempotency check: verify if MediaAsset already exists with this sha256 or filename
    let isDuplicate = false;
    if (mongoose.connection.readyState === 1) {
      try {
        const existingAsset = await MediaAsset.findOne({
          $or: [{ sha256 }, { originalFilename: filename }]
        });
        if (existingAsset) {
          isDuplicate = true;
        }
      } catch (e) {}
    }

    const proposedStorageKey = `media/legacy/${filename}`;
    let status = "PROPOSED_MIGRATION";

    if (isDuplicate) {
      status = "SKIPPED_DUPLICATE";
      duplicateCount++;
    } else {
      proposedCount++;
    }

    items.push({
      filename,
      sizeBytes: stats.size,
      mimeType: detectedMime,
      sha256,
      blogReferences,
      proposedStorageKey,
      migrationStatus: status
    });
  }

  const summary = {
    totalFiles: candidateFiles.length,
    proposed: proposedCount,
    duplicates: duplicateCount,
    skipped: skippedCount,
    dryRun: isDryRun
  };

  console.log("----------------- MIGRATION AUDIT REPORT -----------------");
  console.log(`Total Candidates: ${summary.totalFiles}`);
  console.log(`Proposed to Migrate: ${summary.proposed}`);
  console.log(`Identified Duplicates: ${summary.duplicates}`);
  console.log(`Skipped Non-Files: ${summary.skipped}`);
  console.log("----------------------------------------------------------\n");

  if (didConnectLocally) {
    await mongoose.disconnect();
  }

  return { summary, items };
}

if (require.main === module) {
  const isExecute = process.argv.includes("--execute");
  runMigrationAudit({ dryRun: !isExecute })
    .then((report) => {
      console.log(JSON.stringify(report, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error("Migration audit failed:", err);
      process.exit(1);
    });
}

module.exports = { runMigrationAudit };
