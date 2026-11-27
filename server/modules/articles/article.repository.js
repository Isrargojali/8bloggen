// server/modules/articles/article.repository.js

const Article = require("../../models/Article");
const ArticleRevision = require("../../models/ArticleRevision");

class ArticleRepository {
  async findArticleById(id) {
    return Article.findById(id)
      .populate("categoryId", "name slug key")
      .populate("coverMediaId");
  }

  async findArticleBySlug(slug) {
    return Article.findOne({ slug })
      .populate("categoryId", "name slug key")
      .populate("coverMediaId");
  }

  async slugExists(slug) {
    const existing = await Article.exists({ slug });
    return !!existing;
  }

  async createArticle(articleData) {
    const article = new Article(articleData);
    return article.save();
  }

  async updateArticle(id, updateData) {
    return Article.findByIdAndUpdate(id, { $set: updateData }, { new: true, runValidators: true });
  }

  async findRevisionById(id) {
    return ArticleRevision.findById(id);
  }

  async findLatestRevision(articleId) {
    return ArticleRevision.findOne({ articleId }).sort({ revisionNumber: -1 });
  }

  async createRevision(revisionData) {
    const revision = new ArticleRevision(revisionData);
    return revision.save();
  }

  async findRevisionsByArticleId(articleId) {
    return ArticleRevision.find({ articleId }).sort({ revisionNumber: -1 });
  }

  async findArticlesByContributor(contributorId, filter = {}, { page = 1, pageSize = 20 } = {}) {
    const query = { contributorId, ...filter };
    const skip = Math.max(0, (page - 1) * pageSize);

    const [articles, total] = await Promise.all([
      Article.find(query)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .populate("categoryId", "name slug key")
        .populate("currentRevisionId", "revisionNumber title summary sources createdAt updatedAt"),
      Article.countDocuments(query)
    ]);

    return { articles, total };
  }

  async countContributorArticlesByStatus(contributorId) {
    const [draftCount, submittedCount, needsChangesCount, publishedCount] = await Promise.all([
      Article.countDocuments({ contributorId, status: "DRAFT" }),
      Article.countDocuments({ contributorId, status: "SUBMITTED" }),
      Article.countDocuments({ contributorId, status: "NEEDS_CHANGES" }),
      Article.countDocuments({ contributorId, status: "PUBLISHED" })
    ]);

    return {
      DRAFT: draftCount,
      SUBMITTED: submittedCount,
      NEEDS_CHANGES: needsChangesCount,
      PUBLISHED: publishedCount
    };
  }

  async findArticlesByOrganization(organizationId, filter = {}, { page = 1, pageSize = 20 } = {}) {
    const query = { organizationId, ...filter };
    const skip = Math.max(0, (page - 1) * pageSize);

    const [articles, total] = await Promise.all([
      Article.find(query)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .populate("categoryId", "name slug key")
        .populate("contributorId", "_id name avatar")
        .populate("currentRevisionId", "revisionNumber title summary sources createdAt updatedAt"),
      Article.countDocuments(query)
    ]);

    return { articles, total };
  }

  async countOrganizationArticlesByStatus(organizationId) {
    const [draftCount, submittedCount, needsChangesCount, publishedCount] = await Promise.all([
      Article.countDocuments({ organizationId, status: "DRAFT" }),
      Article.countDocuments({ organizationId, status: "SUBMITTED" }),
      Article.countDocuments({ organizationId, status: "NEEDS_CHANGES" }),
      Article.countDocuments({ organizationId, status: "PUBLISHED" })
    ]);

    return {
      DRAFT: draftCount,
      SUBMITTED: submittedCount,
      NEEDS_CHANGES: needsChangesCount,
      PUBLISHED: publishedCount
    };
  }
}

module.exports = new ArticleRepository();

