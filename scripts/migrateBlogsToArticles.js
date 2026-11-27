// scripts/migrateBlogsToArticles.js

/**
 * 8bloggen - Legacy Blog to Article Migration Utility
 * 
 * CRITICAL SAFETY RULES:
 * 1. Default mode is ALWAYS DRY RUN.
 * 2. Never mutates or deletes legacy Blog documents.
 * 3. Never runs against production without explicit flags.
 * 
 * Usage:
 *   Dry-Run (Default):
 *     node scripts/migrateBlogsToArticles.js --dry-run
 * 
 *   Write-Mode (Requires double confirmation):
 *     node scripts/migrateBlogsToArticles.js --execute --confirm-migration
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

const Blog = require("../server/models/Blog");
const Article = require("../server/models/Article");
const ArticleRevision = require("../server/models/ArticleRevision");
const Category = require("../server/models/Category");
const { ARTICLE_STATUSES } = require("../server/domain/articleStatus");
const { BYLINE_TYPES } = require("../server/domain/bylineTypes");
const { VERIFICATION_STATES } = require("../server/domain/verificationStates");
const { normalizeSlug, generateUniqueSlug } = require("../server/services/slugService");

/**
 * Core migration calculation logic.
 * Computes mapping for an array of blogs against existing categories and slugs.
 */
function calculateMigrationPlan(blogs = [], categories = [], existingSlugs = new Set()) {
  const plan = [];
  const assignedSlugs = new Set(existingSlugs);

  for (const blog of blogs) {
    const baseSlug = normalizeSlug(blog.title);
    let targetSlug = baseSlug;
    let collisionCount = 1;

    while (assignedSlugs.has(targetSlug)) {
      collisionCount += 1;
      targetSlug = `${baseSlug}-${collisionCount}`;
    }
    assignedSlugs.add(targetSlug);

    // Category determination
    // Since legacy blogs have no category field, flag CATEGORY_REVIEW_REQUIRED
    const categoryReviewRequired = true;
    const defaultCategory = categories.length > 0 ? categories[0]._id : null;

    plan.push({
      legacyBlogId: blog._id.toString(),
      originalTitle: blog.title,
      proposedSlug: targetSlug,
      hadSlugCollision: collisionCount > 1,
      authorId: blog.author ? (blog.author._id || blog.author).toString() : null,
      tagsCount: Array.isArray(blog.tags) ? blog.tags.length : 0,
      hasImage: !!blog.image,
      imageFile: blog.image || "",
      categoryStatus: categoryReviewRequired ? "CATEGORY_REVIEW_REQUIRED" : "RESOLVED",
      assignedCategoryId: defaultCategory,
      verificationStatus: VERIFICATION_STATES.LEGACY_UNVERIFIED,
      proposedStatus: ARTICLE_STATUSES.PUBLISHED,
      createdAt: blog.createdAt,
      updatedAt: blog.updatedAt
    });
  }

  return plan;
}

async function runMigration(options = {}) {
  const isExecute = options.execute === true && options.confirmMigration === true;
  const isDryRun = !isExecute;

  console.log("=================================================");
  console.log("8bloggen - Legacy Blog to Article Migration");
  console.log(`Mode: ${isDryRun ? "DRY RUN (read-only, no database writes)" : "EXECUTE (writing to database)"}`);
  console.log("=================================================");

  const mongoUri = process.env.MONGO_URI || "mongodb://localhost:27017/8bloggen";

  if (process.env.NODE_ENV === "production" && !options.confirmProduction) {
    throw new Error("ABORTED: Cannot run migration in production without explicit --confirm-production flag.");
  }

  await mongoose.connect(mongoUri);
  console.log("Connected to MongoDB:", mongoUri);

  try {
    const blogs = await Blog.find().lean();
    console.log(`Discovered ${blogs.length} legacy Blog records in database.`);

    const categories = await Category.find().lean();
    console.log(`Discovered ${categories.length} registered Categories.`);

    const existingArticles = await Article.find({}, { slug: 1 }).lean();
    const existingSlugs = new Set(existingArticles.map((a) => a.slug));

    const plan = calculateMigrationPlan(blogs, categories, existingSlugs);

    // Summary Statistics
    let collisionCount = 0;
    let reviewRequiredCount = 0;
    let withImages = 0;

    console.log("\n--- Proposed Article Conversions ---");
    plan.forEach((item, index) => {
      if (item.hadSlugCollision) collisionCount++;
      if (item.categoryStatus === "CATEGORY_REVIEW_REQUIRED") reviewRequiredCount++;
      if (item.hasImage) withImages++;

      console.log(
        `[#${index + 1}] "${item.originalTitle.slice(0, 40)}" ` +
        `-> slug: "${item.proposedSlug}" ` +
        `| category: [${item.categoryStatus}] ` +
        `| verification: [${item.verificationStatus}] ` +
        `| image: ${item.hasImage ? item.imageFile : "none"}`
      );
    });

    console.log("\n=================================================");
    console.log("MIGRATION ASSESSMENT REPORT:");
    console.log(`- Total Legacy Blogs Found: ${blogs.length}`);
    console.log(`- Proposed Articles: ${plan.length}`);
    console.log(`- Slug Collisions Handled: ${collisionCount}`);
    console.log(`- Category Review Required: ${reviewRequiredCount}`);
    console.log(`- Posts with Cover Images: ${withImages}`);
    console.log(`- Verification Status: ALL marked as '${VERIFICATION_STATES.LEGACY_UNVERIFIED}'`);
    console.log("- Legacy Blog Records Mutated: 0 (original collection untouched)");
    console.log("=================================================");

    if (isDryRun) {
      console.log("\n[SAFETY CONFIRMATION] Dry-run complete. Zero documents were created, modified, or deleted.");
      return {
        dryRun: true,
        totalEvaluated: blogs.length,
        plan
      };
    }

    // Execution phase (requires explicit --execute AND --confirm-migration)
    console.log("\nApplying database writes...");
    let createdCount = 0;

    for (const item of plan) {
      // Check if already migrated
      const alreadyMigrated = await Article.exists({ "legacy.legacyBlogId": item.legacyBlogId });
      if (alreadyMigrated) {
        console.log(`Skipping already migrated blog: ${item.legacyBlogId}`);
        continue;
      }

      const blog = blogs.find((b) => b._id.toString() === item.legacyBlogId);

      const article = new Article({
        slug: item.proposedSlug,
        categoryId: item.assignedCategoryId,
        status: item.proposedStatus,
        contributorId: item.authorId,
        publicBylineType: BYLINE_TYPES.CONTRIBUTOR,
        publicBylineId: item.authorId,
        verificationState: VERIFICATION_STATES.LEGACY_UNVERIFIED,
        tags: Array.isArray(blog.tags) ? blog.tags : [],
        coverMediaId: blog.image || "",
        publishedAt: blog.createdAt,
        lastPublicUpdateAt: blog.updatedAt,
        legacy: {
          sourceType: "legacy_blog",
          legacyBlogId: blog._id
        }
      });
      await article.save();

      const revision = new ArticleRevision({
        articleId: article._id,
        revisionNumber: 1,
        title: blog.title,
        summary: "",
        contentHTML: blog.content,
        sources: [], // Legacy blogs have no structured sources
        contributorId: item.authorId,
        changeNote: "Migrated from legacy Blog",
        verificationStatus: VERIFICATION_STATES.LEGACY_UNVERIFIED
      });
      await revision.save();

      article.currentRevisionId = revision._id;
      article.publishedRevisionId = revision._id;
      await article.save();

      createdCount++;
    }

    console.log(`Successfully migrated ${createdCount} articles.`);
    return {
      dryRun: false,
      createdCount,
      plan
    };
  } finally {
    await mongoose.disconnect();
  }
}

// CLI Execution Handler
if (require.main === module) {
  const args = process.argv.slice(2);
  const execute = args.includes("--execute");
  const confirmMigration = args.includes("--confirm-migration");
  const confirmProduction = args.includes("--confirm-production");

  runMigration({ execute, confirmMigration, confirmProduction })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Migration utility error:", err.message);
      process.exit(1);
    });
}

module.exports = {
  calculateMigrationPlan,
  runMigration
};
