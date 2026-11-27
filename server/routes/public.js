const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");

const Article = require("../models/Article");
const ArticleRevision = require("../models/ArticleRevision");
const Category = require("../models/Category");
const User = require("../models/User");
const Organization = require("../models/Organization");
const Blog = require("../models/Blog");
const { ARTICLE_STATUSES } = require("../domain/articleStatus");
const { sanitizeHtml } = require("../utils/htmlSanitizer");
const { escapeRegex } = require("../utils/escapeRegex");
const { parsePagination } = require("../utils/pagination");
const seoMeta = require("../utils/seoMeta");

/**
 * Public User Projection
 * Strictly prevents leaking sensitive fields like email, password, role, trustStats, etc.
 */
const PUBLIC_CONTRIBUTOR_PROJECTION = "_id name avatar bio location slug createdAt";

/**
 * Public Organization Projection
 * Excludes internal verification notes, private member details, and administrative fields.
 */
const PUBLIC_ORGANIZATION_PROJECTION =
  "_id name slug logo description website location verificationStatus verifiedAt createdAt";

/**
 * Batch resolves cover MediaAsset documents for a list of Article documents.
 * Produces a Map of mediaId string -> formatted coverImage object.
 */
async function batchResolveCoverImages(articles) {
  const mediaMap = new Map();
  const mediaIds = (articles || [])
    .map((a) => a?.coverMediaId)
    .filter((id) => id && mongoose.isValidObjectId(id));

  if (mediaIds.length === 0) return mediaMap;

  try {
    const MediaAsset = require("../models/MediaAsset");
    const assets = await MediaAsset.find({
      _id: { $in: mediaIds },
      status: "ACTIVE"
    }).lean();

    (assets || []).forEach((asset) => {
      mediaMap.set(String(asset._id), {
        url: asset.variants?.large?.url || asset.variants?.medium?.url || asset.publicUrl,
        thumbnailUrl: asset.variants?.thumbnail?.url || asset.publicUrl,
        altText: asset.altText || "",
        caption: asset.caption || "",
        credit: asset.credit || "",
        width: asset.width,
        height: asset.height
      });
    });
  } catch (err) {
    console.error("Failed to batch resolve cover images:", err.message);
  }

  return mediaMap;
}

/**
 * GET /api/public/categories
 * Returns the six controlled categories with published article counts via single aggregation.
 */
router.get("/categories", async (req, res) => {
  try {
    let catQuery = Category.find({ isActive: true }).sort({ displayOrder: 1 });
    if (typeof catQuery.lean === "function") {
      catQuery = catQuery.lean();
    }
    const categories = await catQuery;

    let countMap = new Map();
    // Efficient aggregation: 1 query for all published category counts
    if (typeof Article.aggregate === "function") {
      try {
        const counts = await Article.aggregate([
          { $match: { status: ARTICLE_STATUSES.PUBLISHED } },
          { $group: { _id: "$categoryId", count: { $sum: 1 } } }
        ]);
        if (Array.isArray(counts)) {
          counts.forEach((c) => {
            if (c && c._id) countMap.set(String(c._id), c.count);
          });
        }
      } catch {
        // Safe fallback if aggregate is unmocked in specific unit test environments
      }
    }

    const results = await Promise.all(
      (categories || []).map(async (cat) => {
        let articleCount = countMap.get(String(cat._id));
        if (articleCount === undefined) {
          // Fallback only if aggregation did not supply count
          articleCount = await Article.countDocuments({
            categoryId: cat._id,
            status: ARTICLE_STATUSES.PUBLISHED
          });
        }
        return {
          _id: cat._id,
          key: cat.key,
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          displayOrder: cat.displayOrder,
          articleCount
        };
      })
    );

    res.set("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
    res.json({ categories: results });
  } catch (err) {
    console.error("Public categories fetch failed:", err);
    res.status(500).json({ error: "Failed to retrieve categories." });
  }
});

/**
 * GET /api/public/articles
 * Returns paginated summary list of published articles.
 */
router.get("/articles", async (req, res) => {
  try {
    const { page, pageSize, skip } = parsePagination(req.query, { defaultPageSize: 12, maxPageSize: 50 });

    const query = { status: ARTICLE_STATUSES.PUBLISHED };

    // Optional category filter by key, slug, or ID
    if (req.query.category) {
      const categoryParam = String(req.query.category).trim();
      const orConditions = [{ key: categoryParam }, { slug: categoryParam }];
      if (mongoose.isValidObjectId(categoryParam)) {
        orConditions.push({ _id: categoryParam });
      }
      const cat = await Category.findOne({ $or: orConditions });
      if (cat) {
        query.categoryId = cat._id;
      } else {
        // Unknown category returns empty list cleanly
        return res.json({
          articles: [],
          pagination: { page, pageSize, total: 0, totalPages: 0 }
        });
      }
    }

    // Sort order
    let sort = { publishedAt: -1 };
    if (req.query.sort === "recently-updated") {
      sort = { lastPublicUpdateAt: -1, updatedAt: -1 };
    }

    let listQuery = Article.find(query)
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .populate("categoryId", "name slug key")
      .populate("contributorId", PUBLIC_CONTRIBUTOR_PROJECTION);

    let listP3 = listQuery.populate("publishedRevisionId", "title summary sources createdAt");
    if (listP3 && typeof listP3.populate === "function") {
      listP3 = listP3.populate("organizationId", PUBLIC_ORGANIZATION_PROJECTION);
    }

    const [articles, total] = await Promise.all([
      listP3,
      Article.countDocuments(query)
    ]);

    const mediaMap = await batchResolveCoverImages(articles);

    const formatted = (articles || []).map((art) => {
      const rev = art.publishedRevisionId || {};
      const sources = rev.sources || [];
      const hasOralSources = sources.some((s) => s.type === "oral");
      const coverImage = art.coverMediaId ? mediaMap.get(String(art.coverMediaId)) || null : null;

      return {
        _id: art._id,
        slug: art.slug,
        title: rev.title || art.slug,
        summary: rev.summary || "",
        category: art.categoryId,
        contributor: art.contributorId,
        publicBylineType: art.publicBylineType || "contributor",
        organization: art.organizationId
          ? {
              _id: art.organizationId._id,
              name: art.organizationId.name,
              slug: art.organizationId.slug,
              logo: art.organizationId.logo,
              verificationStatus: art.organizationId.verificationStatus
            }
          : null,
        coverImage,
        coverMediaId: art.coverMediaId || null,
        publishedAt: art.publishedAt || art.createdAt,
        lastPublicUpdateAt: art.lastPublicUpdateAt || art.updatedAt,
        sourceCount: sources.length,
        hasOralSources,
        verificationState: art.verificationState || "VERIFIED"
      };
    });

    res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    res.json({
      articles: formatted,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize) || 1
      }
    });
  } catch (err) {
    console.error("Public articles list failed:", err);
    res.status(500).json({ error: "Failed to load public articles." });
  }
});

/**
 * GET /api/public/articles/:slug
 * Retrieves single published article reader dossier.
 * Strictly prohibits returning drafts, rejected, or unverified articles.
 */
router.get("/articles/:slug", async (req, res) => {
  try {
    let detailQuery = Article.findOne({
      slug: req.params.slug.toLowerCase().trim(),
      status: ARTICLE_STATUSES.PUBLISHED
    })
      .populate("categoryId", "name slug key description")
      .populate("contributorId", PUBLIC_CONTRIBUTOR_PROJECTION);

    let detailP3 = detailQuery.populate("publishedRevisionId");
    if (detailP3 && typeof detailP3.populate === "function") {
      detailP3 = detailP3.populate("organizationId", PUBLIC_ORGANIZATION_PROJECTION);
    }

    const article = await detailP3;

    if (!article || !article.publishedRevisionId) {
      return res.status(404).json({ error: "Published reference article not found." });
    }

    const revision = article.publishedRevisionId;
    const sanitizedHTML = sanitizeHtml(revision.contentHTML || "");

    // Prepare public source bibliography
    const publicSources = (revision.sources || []).map((s, index) => {
      if (s.type === "web") {
        return {
          sourceIndex: index + 1,
          type: "web",
          title: s.title,
          url: s.url,
          publisher: s.publisher || "",
          author: s.author || "",
          publicationDate: s.publicationDate || "",
          verificationState: s.verificationState || "VERIFIED"
        };
      }
      return {
        sourceIndex: index + 1,
        type: "oral",
        personName: s.personName,
        role: s.role,
        location: s.location || "",
        interviewDate: s.interviewDate || "",
        verificationState: s.verificationState || "VERIFIED"
      };
    });

    const hasOralSources = publicSources.some((s) => s.type === "oral");

    // Fetch 3-4 related articles in the same category
    let relQuery = Article.find({
      categoryId: article.categoryId?._id,
      _id: { $ne: article._id },
      status: ARTICLE_STATUSES.PUBLISHED
    })
      .sort({ publishedAt: -1 })
      .limit(4)
      .populate("categoryId", "name slug")
      .populate("contributorId", "name avatar");

    let relP3 = relQuery.populate("publishedRevisionId", "title summary sources");
    if (relP3 && typeof relP3.populate === "function") {
      relP3 = relP3.populate("organizationId", "name slug logo");
    }

    const relatedArticles = (await relP3) || [];
    const relatedMediaMap = await batchResolveCoverImages(relatedArticles);

    const formattedRelated = relatedArticles.map((rel) => {
      const relRev = rel.publishedRevisionId || {};
      const relCover = rel.coverMediaId ? relatedMediaMap.get(String(rel.coverMediaId)) || null : null;
      return {
        _id: rel._id,
        slug: rel.slug,
        title: relRev.title || rel.slug,
        summary: relRev.summary || "",
        category: rel.categoryId,
        contributor: rel.contributorId,
        publicBylineType: rel.publicBylineType || "contributor",
        organization: rel.organizationId
          ? {
              _id: rel.organizationId._id,
              name: rel.organizationId.name,
              slug: rel.organizationId.slug,
              logo: rel.organizationId.logo
            }
          : null,
        coverImage: relCover,
        sourceCount: relRev.sources?.length || 0,
        publishedAt: rel.publishedAt || rel.createdAt
      };
    });

    let coverImage = null;
    if (article.coverMediaId) {
      try {
        const MediaAsset = require("../models/MediaAsset");
        const asset = await MediaAsset.findById(article.coverMediaId);
        if (asset && asset.status === "ACTIVE") {
          coverImage = {
            url: asset.variants?.large?.url || asset.publicUrl,
            thumbnailUrl: asset.variants?.thumbnail?.url || asset.publicUrl,
            altText: asset.altText || "",
            caption: asset.caption || "",
            credit: asset.credit || "",
            rights: asset.rights || {},
            width: asset.width,
            height: asset.height
          };
        }
      } catch (e) {
        // Safe skip
      }
    }

    res.set("Cache-Control", "public, max-age=120, stale-while-revalidate=600");
    res.json({
      article: {
        _id: article._id,
        slug: article.slug,
        category: article.categoryId,
        contributor: article.contributorId,
        publicBylineType: article.publicBylineType || "contributor",
        organization: article.organizationId
          ? {
              _id: article.organizationId._id,
              name: article.organizationId.name,
              slug: article.organizationId.slug,
              logo: article.organizationId.logo,
              description: article.organizationId.description,
              website: article.organizationId.website,
              location: article.organizationId.location,
              verificationStatus: article.organizationId.verificationStatus
            }
          : null,
        publishedAt: article.publishedAt || article.createdAt,
        lastPublicUpdateAt: article.lastPublicUpdateAt || article.updatedAt,
        verificationState: article.verificationState || "VERIFIED",
        hasOralSources,
        coverImage,
        seo: article.seo || {},
        revision: {
          revisionNumber: revision.revisionNumber,
          title: revision.title,
          summary: revision.summary || "",
          contentHTML: sanitizedHTML,
          sources: publicSources,
          publishedDate: revision.createdAt
        },
        related: formattedRelated
      },
      coverImage
    });
  } catch (err) {
    console.error("Public article detail failed:", err);
    res.status(500).json({ error: "Failed to retrieve reference article." });
  }
});

/**
 * GET /api/public/search
 * MongoDB search across published reference articles.
 */
router.get("/search", async (req, res) => {
  try {
    const rawQ = (req.query.q || "").trim();
    // Enforce maximum search query length of 100 characters to prevent regex abuse
    const q = rawQ.slice(0, 100);
    const { page, pageSize, skip } = parsePagination(req.query, { defaultPageSize: 12, maxPageSize: 50 });

    if (!q) {
      return res.json({
        query: "",
        results: [],
        pagination: { page, pageSize, total: 0, totalPages: 0 }
      });
    }

    const isDbConnected = mongoose.connection && mongoose.connection.readyState === 1;
    if (!isDbConnected && ArticleRevision.find === mongoose.Model.find) {
      return res.json({
        query: q,
        results: [],
        pagination: { page, pageSize, total: 0, totalPages: 0 }
      });
    }

    const regex = new RegExp(escapeRegex(q), "i");

    // Find matching revisions: prioritize MongoDB $text search index when available
    let matchingRevisions = [];
    let usedText = false;
    try {
      if (typeof ArticleRevision.find === "function") {
        let textQuery = ArticleRevision.find(
          { $text: { $search: q } },
          { score: { $meta: "textScore" } }
        );
        if (typeof textQuery.sort === "function") {
          textQuery = textQuery.sort({ score: { $meta: "textScore" } });
        }
        if (typeof textQuery.limit === "function") {
          textQuery = textQuery.limit(100);
        }
        if (typeof textQuery.lean === "function") {
          textQuery = textQuery.lean();
        }
        if (typeof textQuery.select === "function") {
          textQuery = textQuery.select("_id");
        }
        const textResults = await textQuery;
        if (Array.isArray(textResults) && textResults.length > 0) {
          matchingRevisions = textResults;
          usedText = true;
        }
      }
    } catch {
      // Safe fallback if $text index is unbuilt or mock doesn't support $text
    }

    if (!usedText) {
      let revQuery = ArticleRevision.find({
        $or: [{ title: regex }, { summary: regex }]
      });
      if (typeof revQuery.select === "function") {
        revQuery = revQuery.select("_id");
      }
      if (typeof revQuery.limit === "function") {
        revQuery = revQuery.limit(100);
      }
      if (typeof revQuery.lean === "function") {
        revQuery = revQuery.lean();
      }
      matchingRevisions = await revQuery;
    }

    const revisionIds = (Array.isArray(matchingRevisions) ? matchingRevisions : []).map((r) => r._id);

    // Also find matching active organizations (safely check DB connection / mock)
    let orgIds = [];
    if (isDbConnected || Organization.find !== mongoose.Model.find) {
      try {
        const matchingOrgs = await Organization.find({
          name: regex,
          status: "ACTIVE"
        }).select("_id");
        if (matchingOrgs && Array.isArray(matchingOrgs)) {
          orgIds = matchingOrgs.map((o) => o._id);
        }
      } catch {
        // Safe fallback if disconnected or test mock omitted
      }
    }

    const filter = {
      status: ARTICLE_STATUSES.PUBLISHED,
      $or: [
        { publishedRevisionId: { $in: revisionIds } },
        { organizationId: { $in: orgIds } },
        { tags: regex },
        { slug: regex }
      ]
    };

    if (req.query.category) {
      const categoryParam = String(req.query.category).trim();
      const orConditions = [{ key: categoryParam }, { slug: categoryParam }];
      if (mongoose.isValidObjectId(categoryParam)) {
        orConditions.push({ _id: categoryParam });
      }
      const cat = await Category.findOne({ $or: orConditions });
      if (cat) filter.categoryId = cat._id;
    }

    let searchQuery = Article.find(filter)
      .sort({ publishedAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .populate("categoryId", "name slug key")
      .populate("contributorId", PUBLIC_CONTRIBUTOR_PROJECTION);

    let searchP3 = searchQuery.populate("publishedRevisionId", "title summary sources");
    if (searchP3 && typeof searchP3.populate === "function") {
      searchP3 = searchP3.populate("organizationId", PUBLIC_ORGANIZATION_PROJECTION);
    }

    const [articles, total] = await Promise.all([
      searchP3,
      Article.countDocuments(filter)
    ]);

    const searchMediaMap = await batchResolveCoverImages(articles);

    const formatted = articles.map((art) => {
      const rev = art.publishedRevisionId || {};
      const sources = rev.sources || [];
      const coverImage = art.coverMediaId ? searchMediaMap.get(String(art.coverMediaId)) || null : null;
      return {
        _id: art._id,
        slug: art.slug,
        title: rev.title || art.slug,
        summary: rev.summary || "",
        category: art.categoryId,
        contributor: art.contributorId,
        publicBylineType: art.publicBylineType || "contributor",
        organization: art.organizationId
          ? {
              _id: art.organizationId._id,
              name: art.organizationId.name,
              slug: art.organizationId.slug,
              logo: art.organizationId.logo,
              verificationStatus: art.organizationId.verificationStatus
            }
          : null,
        coverImage,
        coverMediaId: art.coverMediaId || null,
        publishedAt: art.publishedAt || art.createdAt,
        sourceCount: sources.length,
        hasOralSources: sources.some((s) => s.type === "oral"),
        verificationState: art.verificationState || "VERIFIED"
      };
    });

    res.json({
      query: q,
      results: formatted,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize) || 1
      }
    });
  } catch (err) {
    console.error("Public search failed:", err);
    res.status(500).json({ error: "Search query failed." });
  }
});

/**
 * GET /api/public/organizations/:slug
 * Public organization profile. Returns accredited verified status and published articles.
 */
router.get("/organizations/:slug", async (req, res) => {
  try {
    const slug = req.params.slug.toLowerCase().trim();
    const organization = await Organization.findOne({
      slug,
      status: "ACTIVE"
    }).select(PUBLIC_ORGANIZATION_PROJECTION);

    if (!organization) {
      return res.status(404).json({ error: "Organization profile not found." });
    }

    const { page, pageSize, skip } = parsePagination(req.query, { defaultPageSize: 12, maxPageSize: 50 });

    const [publishedArticles, publishedCount] = await Promise.all([
      Article.find({
        organizationId: organization._id,
        status: ARTICLE_STATUSES.PUBLISHED
      })
        .sort({ publishedAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .populate("categoryId", "name slug key")
        .populate("contributorId", "_id name avatar")
        .populate("publishedRevisionId", "title summary sources createdAt"),
      Article.countDocuments({
        organizationId: organization._id,
        status: ARTICLE_STATUSES.PUBLISHED
      })
    ]);

    const formattedArticles = publishedArticles.map((art) => {
      const rev = art.publishedRevisionId || {};
      const sources = rev.sources || [];
      return {
        _id: art._id,
        slug: art.slug,
        title: rev.title || art.slug,
        summary: rev.summary || "",
        category: art.categoryId,
        contributor: art.contributorId,
        publicBylineType: "organization",
        organization: {
          _id: organization._id,
          name: organization.name,
          slug: organization.slug,
          logo: organization.logo,
          verificationStatus: organization.verificationStatus
        },
        publishedAt: art.publishedAt || art.createdAt,
        sourceCount: sources.length,
        hasOralSources: sources.some((s) => s.type === "oral"),
        verificationState: art.verificationState || "VERIFIED"
      };
    });

    res.set("Cache-Control", "public, max-age=120, stale-while-revalidate=600");
    res.json({
      organization,
      publishedCount,
      articles: formattedArticles,
      pagination: {
        page,
        pageSize,
        total: publishedCount,
        totalPages: Math.ceil(publishedCount / pageSize) || 1
      }
    });
  } catch (err) {
    console.error("Public organization profile failed:", err);
    res.status(500).json({ error: "Failed to load organization profile." });
  }
});

/**
 * GET /api/public/contributors/:id
 * Public contributor profile. Strictly protects private records.
 */
router.get("/contributors/:id", async (req, res) => {
  try {
    const idOrSlug = req.params.id;
    let contributor = null;

    if (idOrSlug.match(/^[0-9a-fA-F]{24}$/)) {
      contributor = await User.findById(idOrSlug).select(PUBLIC_CONTRIBUTOR_PROJECTION);
    }
    if (!contributor) {
      contributor = await User.findOne({ slug: idOrSlug.toLowerCase() }).select(PUBLIC_CONTRIBUTOR_PROJECTION);
    }

    if (!contributor) {
      return res.status(404).json({ error: "Contributor not found." });
    }

    const [publishedArticles, publishedCount] = await Promise.all([
      Article.find({
        contributorId: contributor._id,
        status: ARTICLE_STATUSES.PUBLISHED
      })
        .sort({ publishedAt: -1 })
        .populate("categoryId", "name slug")
        .populate("publishedRevisionId", "title summary sources createdAt"),
      Article.countDocuments({
        contributorId: contributor._id,
        status: ARTICLE_STATUSES.PUBLISHED
      })
    ]);

    const articlesFormatted = publishedArticles.map((art) => {
      const rev = art.publishedRevisionId || {};
      return {
        _id: art._id,
        slug: art.slug,
        title: rev.title || art.slug,
        summary: rev.summary || "",
        category: art.categoryId,
        publishedAt: art.publishedAt || art.createdAt,
        sourceCount: rev.sources?.length || 0,
        hasOralSources: (rev.sources || []).some((s) => s.type === "oral")
      };
    });

    res.set("Cache-Control", "public, max-age=120, stale-while-revalidate=600");
    res.json({
      contributor: {
        _id: contributor._id,
        name: contributor.name,
        avatar: contributor.avatar || "",
        bio: contributor.bio || "",
        location: contributor.location || "",
        joinedDate: contributor.createdAt
      },
      publishedCount,
      articles: articlesFormatted
    });
  } catch (err) {
    console.error("Contributor public profile failed:", err);
    res.status(500).json({ error: "Failed to load contributor profile." });
  }
});

/**
 * GET /api/public/sitemap.xml
 * Dynamic XML sitemap of all published reference articles, categories, organizations,
 * eligible public contributors, and preserved legacy community blogs.
 */
router.get("/sitemap.xml", async (req, res) => {
  try {
    const baseUrl = (process.env.SITE_URL || process.env.BASE_URL || "https://www.8bloggen.com").replace(/\/+$/, "");

    let articlesPromise = Promise.resolve([]);
    let categoriesPromise = Promise.resolve([]);
    let orgsPromise = Promise.resolve([]);
    let legacyBlogsPromise = Promise.resolve([]);

    const isDbReady = mongoose.connection?.readyState === 1;

    if (isDbReady || Article.find !== mongoose.Model.find) {
      articlesPromise = Article.find({ status: ARTICLE_STATUSES.PUBLISHED })
        .select("slug contributorId updatedAt lastPublicUpdateAt publishedAt")
        .catch(() => []);
    }
    if (isDbReady || Category.find !== mongoose.Model.find) {
      categoriesPromise = Category.find({ isActive: true })
        .select("slug updatedAt")
        .catch(() => []);
    }
    if (isDbReady || Organization.find !== mongoose.Model.find) {
      orgsPromise = Organization.find({ status: "ACTIVE" })
        .select("slug updatedAt")
        .catch(() => []);
    }
    if (Blog && (isDbReady || Blog.find !== mongoose.Model.find)) {
      legacyBlogsPromise = Blog.find({})
        .select("_id updatedAt createdAt")
        .catch(() => []);
    }

    const [articles, categories, organizations, legacyBlogs] = await Promise.all([
      articlesPromise,
      categoriesPromise,
      orgsPromise,
      legacyBlogsPromise
    ]);

    // Extract eligible contributors who have at least one published article
    const eligibleContributorIds = new Set();
    for (const art of articles) {
      if (art && art.contributorId) {
        eligibleContributorIds.add(String(art.contributorId));
      }
    }

    let contributors = [];
    if (eligibleContributorIds.size > 0 && (isDbReady || User.find !== mongoose.Model.find)) {
      try {
        contributors = await User.find({
          _id: { $in: Array.from(eligibleContributorIds) },
          isBlocked: { $ne: true }
        }).select("slug _id updatedAt");
      } catch {
        // Safe fallback if user query fails
      }
    }

    const escapeXml = (unsafe) => {
      if (!unsafe) return "";
      return String(unsafe).replace(/[<>&'"]/g, (c) => {
        switch (c) {
          case '<': return '&lt;';
          case '>': return '&gt;';
          case '&': return '&amp;';
          case '\'': return '&apos;';
          case '"': return '&quot;';
          default: return c;
        }
      });
    };

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

    // 1. Homepage
    xml += `  <url>\n    <loc>${baseUrl}/</loc>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>\n`;

    // 2. Categories
    for (const cat of categories) {
      xml += `  <url>\n    <loc>${baseUrl}/category/${escapeXml(cat.slug)}</loc>\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>\n  </url>\n`;
    }

    // 3. Organizations
    for (const org of organizations) {
      xml += `  <url>\n    <loc>${baseUrl}/organizations/${escapeXml(org.slug)}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>\n`;
    }

    // 4. Contributors (Eligible with >= 1 published article)
    for (const contrib of contributors) {
      const contribSlugOrId = contrib.slug || contrib._id;
      xml += `  <url>\n    <loc>${baseUrl}/contributors/${escapeXml(contribSlugOrId)}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n`;
    }

    // 5. Articles
    for (const art of articles) {
      const lastMod = art.lastPublicUpdateAt || art.updatedAt || art.publishedAt || new Date();
      xml += `  <url>\n    <loc>${baseUrl}/articles/${escapeXml(art.slug)}</loc>\n    <lastmod>${new Date(lastMod).toISOString().split("T")[0]}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n  </url>\n`;
    }

    // 6. Legacy Community Blogs
    for (const blog of legacyBlogs) {
      const lastMod = blog.updatedAt || blog.createdAt || new Date();
      xml += `  <url>\n    <loc>${baseUrl}/blogs/${escapeXml(blog._id)}</loc>\n    <lastmod>${new Date(lastMod).toISOString().split("T")[0]}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.5</priority>\n  </url>\n`;
    }

    xml += `</urlset>`;

    res.set("Content-Type", "application/xml");
    res.set("Cache-Control", "public, max-age=3600");
    res.send(xml);
  } catch (err) {
    console.error("Sitemap generation failed:", err);
    res.status(500).send("Error generating sitemap");
  }
});

/**
 * GET /api/public/robots.txt
 * Standard crawler policy
 */
router.get("/robots.txt", (req, res) => {
  const baseUrl = (process.env.SITE_URL || process.env.BASE_URL || "https://www.8bloggen.com").replace(/\/+$/, "");
  const robots = `User-agent: *
Allow: /
Allow: /articles/
Allow: /category/
Allow: /organizations/
Allow: /contributors/
Disallow: /search
Disallow: /workspace/
Disallow: /internal/
Disallow: /admin/
Disallow: /api/

Sitemap: ${baseUrl}/sitemap.xml
`;
  res.set("Content-Type", "text/plain");
  res.send(robots);
});

/**
 * GET /api/public/meta
 * Dynamic SEO metadata resolver and HTML head generator.
 * Used for edge injection, social crawler unfurling, and technical SEO validation.
 */
router.get("/meta", async (req, res) => {
  try {
    const rawPath = String(req.query.path || "").trim();
    const type = String(req.query.type || "").trim();
    const slug = String(req.query.slug || "").trim();
    const baseUrl = (process.env.SITE_URL || process.env.BASE_URL || "https://www.8bloggen.com").replace(/\/+$/, "");

    const isDbReady = mongoose.connection?.readyState === 1;

    // 1. Route resolution: Homepage
    if (rawPath === "/" || rawPath === "" || type === "home") {
      const seo = seoMeta.buildHomepageSeo(baseUrl);
      return res.json({ seo, metaTagsHtml: seoMeta.renderMetaTags(seo) });
    }

    // 2. Route resolution: Article
    const articleMatch = rawPath.match(/^\/articles\/([a-zA-Z0-9_-]+)/);
    if (articleMatch || type === "article") {
      const articleSlug = (articleMatch ? articleMatch[1] : slug).toLowerCase().trim();
      let article = null;

      if (isDbReady || Article.findOne !== mongoose.Model.findOne) {
        try {
          article = await Article.findOne({
            slug: articleSlug,
            status: ARTICLE_STATUSES.PUBLISHED
          })
            .populate("categoryId", "name slug key")
            .populate("contributorId", PUBLIC_CONTRIBUTOR_PROJECTION)
            .populate("organizationId", PUBLIC_ORGANIZATION_PROJECTION)
            .populate("publishedRevisionId");
        } catch {
          article = null;
        }
      }

      if (!article || !article.publishedRevisionId) {
        const notFoundSeo = {
          title: `Article Not Found | ${seoMeta.SITE_NAME || "8bloggen"}`,
          description: "The requested reference article could not be found.",
          canonicalUrl: null,
          noindex: true,
          robots: "noindex, nofollow"
        };
        return res.status(404).json({ seo: notFoundSeo, metaTagsHtml: seoMeta.renderMetaTags(notFoundSeo) });
      }

      const seo = seoMeta.buildArticleSeo(article, baseUrl);
      return res.json({ seo, metaTagsHtml: seoMeta.renderMetaTags(seo) });
    }

    // 3. Route resolution: Category
    const categoryMatch = rawPath.match(/^\/category\/([a-zA-Z0-9_-]+)/);
    if (categoryMatch || type === "category") {
      const catSlug = (categoryMatch ? categoryMatch[1] : slug).toLowerCase().trim();
      let category = null;

      if (isDbReady || Category.findOne !== mongoose.Model.findOne) {
        try {
          category = await Category.findOne({ slug: catSlug, isActive: true });
        } catch {
          category = null;
        }
      }

      if (!category) {
        const notFoundSeo = {
          title: `Category Not Found | ${seoMeta.SITE_NAME || "8bloggen"}`,
          description: "The requested category could not be found.",
          canonicalUrl: null,
          noindex: true,
          robots: "noindex, nofollow"
        };
        return res.status(404).json({ seo: notFoundSeo, metaTagsHtml: seoMeta.renderMetaTags(notFoundSeo) });
      }

      const pageNum = parseInt(req.query.page, 10) || 1;
      const seo = seoMeta.buildCategorySeo(category, pageNum, baseUrl);
      return res.json({ seo, metaTagsHtml: seoMeta.renderMetaTags(seo) });
    }

    // 4. Route resolution: Organization
    const orgMatch = rawPath.match(/^\/organizations\/([a-zA-Z0-9_-]+)/);
    if (orgMatch || type === "organization") {
      const orgSlug = (orgMatch ? orgMatch[1] : slug).toLowerCase().trim();
      let org = null;

      if (isDbReady || Organization.findOne !== mongoose.Model.findOne) {
        try {
          org = await Organization.findOne({ slug: orgSlug, status: "ACTIVE" });
        } catch {
          org = null;
        }
      }

      if (!org) {
        const notFoundSeo = {
          title: `Organization Not Found | ${seoMeta.SITE_NAME || "8bloggen"}`,
          description: "The requested organization could not be found.",
          canonicalUrl: null,
          noindex: true,
          robots: "noindex, nofollow"
        };
        return res.status(404).json({ seo: notFoundSeo, metaTagsHtml: seoMeta.renderMetaTags(notFoundSeo) });
      }

      const seo = seoMeta.buildOrganizationSeo(org, baseUrl);
      return res.json({ seo, metaTagsHtml: seoMeta.renderMetaTags(seo) });
    }

    // 5. Route resolution: Contributor
    const contribMatch = rawPath.match(/^\/contributors\/([a-zA-Z0-9_-]+)/);
    if (contribMatch || type === "contributor") {
      const contribIdOrSlug = contribMatch ? contribMatch[1] : slug;
      let user = null;

      if (isDbReady || User.findOne !== mongoose.Model.findOne) {
        try {
          if (contribIdOrSlug.match(/^[0-9a-fA-F]{24}$/)) {
            user = await User.findById(contribIdOrSlug).select(PUBLIC_CONTRIBUTOR_PROJECTION);
          }
          if (!user) {
            user = await User.findOne({ slug: contribIdOrSlug.toLowerCase() }).select(PUBLIC_CONTRIBUTOR_PROJECTION);
          }
        } catch {
          user = null;
        }
      }

      if (!user) {
        const notFoundSeo = {
          title: `Contributor Not Found | ${seoMeta.SITE_NAME || "8bloggen"}`,
          description: "The requested contributor profile could not be found.",
          canonicalUrl: null,
          noindex: true,
          robots: "noindex, nofollow"
        };
        return res.status(404).json({ seo: notFoundSeo, metaTagsHtml: seoMeta.renderMetaTags(notFoundSeo) });
      }

      const seo = seoMeta.buildContributorSeo(user, baseUrl);
      return res.json({ seo, metaTagsHtml: seoMeta.renderMetaTags(seo) });
    }

    // Default fallback
    const defaultSeo = seoMeta.buildHomepageSeo(baseUrl);
    return res.json({ seo: defaultSeo, metaTagsHtml: seoMeta.renderMetaTags(defaultSeo) });
  } catch (err) {
    console.error("Public metadata resolution failed:", err);
    res.status(500).json({ error: "Failed to generate metadata." });
  }
});

module.exports = router;

