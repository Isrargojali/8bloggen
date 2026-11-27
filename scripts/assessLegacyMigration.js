// scripts/assessLegacyMigration.js

/**
 * 8bloggen - Legacy Migration Assessment & Readiness Manifest Utility (Phase 10 Parts 34 & 35)
 * 
 * Performs read-only analysis of legacy Blog records against the target Article schema.
 * STRICTLY READ-ONLY: Performs zero database writes or mutations.
 * 
 * Usage:
 *   node scripts/assessLegacyMigration.js --dry-run
 */

const path = require("path");
const fs = require("fs");

/**
 * Pure evaluation function for calculating migration manifest and readiness summary.
 * 
 * @param {Array} blogs - Array of legacy Blog records
 * @param {Array} categories - Array of controlled categories
 * @param {Set|Array} existingArticleSlugs - Existing slugs already in Articles collection
 * @returns {{ summary: Object, manifest: Array }}
 */
function assessBlogs(blogs = [], categories = [], existingArticleSlugs = new Set()) {
  const existingSlugs = new Set(existingArticleSlugs);
  const seenSlugs = new Set(existingSlugs);

  const manifest = [];
  const summary = {
    totalBlogs: blogs.length,
    ready: 0,
    categoryRequired: 0,
    sourceReviewRequired: 0,
    missingMedia: 0,
    slugCollisions: 0
  };

  const categoryMap = new Map();
  for (const cat of categories) {
    if (cat.slug) categoryMap.set(cat.slug.toLowerCase(), cat);
    if (cat.key) categoryMap.set(cat.key.toLowerCase(), cat);
  }

  for (const blog of blogs) {
    const rawTitle = (blog.title || "").trim();
    const baseSlug = rawTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || `legacy-${blog._id || "article"}`;

    let proposedSlug = baseSlug;
    let hasCollision = false;

    if (seenSlugs.has(proposedSlug)) {
      hasCollision = true;
      summary.slugCollisions++;
      let counter = 1;
      while (seenSlugs.has(`${baseSlug}-${counter}`)) {
        counter++;
      }
      proposedSlug = `${baseSlug}-${counter}`;
    }
    seenSlugs.add(proposedSlug);

    // Assess Category Status
    let matchedCategory = null;
    const blogCategory = (blog.category || "").toLowerCase();
    if (blogCategory && categoryMap.has(blogCategory)) {
      matchedCategory = categoryMap.get(blogCategory);
    }

    const categoryStatus = matchedCategory ? "MATCHED" : "CATEGORY_REQUIRED";
    if (!matchedCategory) {
      summary.categoryRequired++;
    }

    // Assess Media Status
    let mediaStatus = "NO_MEDIA";
    if (blog.image) {
      mediaStatus = "LOCAL_IMAGE_PRESENT";
    } else {
      summary.missingMedia++;
      mediaStatus = "MEDIA_MISSING";
    }

    // Assess Source Status
    // Legacy blogs typically lack the 2 verified source citations required for Articles
    const hasSources = Array.isArray(blog.sources) && blog.sources.length >= 2;
    const sourceStatus = hasSources ? "SUFFICIENT" : "SOURCE_REVIEW_REQUIRED";
    if (!hasSources) {
      summary.sourceReviewRequired++;
    }

    // Overall Readiness Determination
    let readiness = "READY";
    if (!matchedCategory) {
      readiness = "CATEGORY_REQUIRED";
    } else if (!hasSources) {
      readiness = "MANUAL_REVIEW_REQUIRED";
    }

    if (readiness === "READY") {
      summary.ready++;
    }

    manifest.push({
      legacyBlogId: blog._id ? blog._id.toString() : null,
      title: rawTitle,
      proposedSlug,
      hasCollision,
      matchedCategoryId: matchedCategory ? matchedCategory._id : null,
      categoryStatus,
      sourceStatus,
      mediaStatus,
      readiness
    });
  }

  return { summary, manifest };
}

// CLI Execution Guard
if (require.main === module) {
  async function runCLI() {
    console.log("==================================================");
    console.log("8bloggen Legacy Migration Assessment Tool (Phase 10)");
    console.log("Mode: STRICT READ-ONLY DRY RUN (Zero database writes)");
    console.log("==================================================");

    const serverDir = path.join(__dirname, "../server");
    require(path.join(serverDir, "node_modules/dotenv")).config({ path: path.join(serverDir, ".env") });
    const mongoose = require(path.join(serverDir, "node_modules/mongoose"));

    const Blog = require(path.join(serverDir, "models/Blog"));
    const Category = require(path.join(serverDir, "models/Category"));
    const Article = require(path.join(serverDir, "models/Article"));

    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!mongoUri) {
      console.error("❌ MONGO_URI not defined in server/.env");
      process.exit(1);
    }

    try {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
      console.log("Connected to MongoDB for assessment.");

      const [blogs, categories, articles] = await Promise.all([
        Blog.find({}).lean(),
        Category.find({}).lean(),
        Article.find({}).select("slug").lean()
      ]);

      const existingSlugs = new Set(articles.map((a) => a.slug));
      const { summary, manifest } = assessBlogs(blogs, categories, existingSlugs);

      console.log("\n--- Migration Assessment Summary ---");
      console.log(`Total Legacy Blogs:         ${summary.totalBlogs}`);
      console.log(`Migration Ready:            ${summary.ready}`);
      console.log(`Requires Category Mapping:  ${summary.categoryRequired}`);
      console.log(`Requires Source Review:     ${summary.sourceReviewRequired}`);
      console.log(`Missing Media:              ${summary.missingMedia}`);
      console.log(`Slug Collisions Detected:   ${summary.slugCollisions}`);

      console.log("\nSample Assessment Manifest (first 5):");
      console.log(JSON.stringify(manifest.slice(0, 5), null, 2));

      await mongoose.connection.close();
      console.log("\nAssessment complete. No records were modified.");
      process.exit(0);
    } catch (err) {
      console.error("Assessment failed:", err.message);
      if (mongoose.connection) await mongoose.connection.close();
      process.exit(1);
    }
  }

  runCLI();
}

module.exports = {
  assessBlogs
};
