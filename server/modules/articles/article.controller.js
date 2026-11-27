// server/modules/articles/article.controller.js

const articleService = require("./article.service");

class ArticleController {
  async createDraft(req, res) {
    try {
      const result = await articleService.createDraft(req.user, req.body);
      res.status(201).json({
        message: "Draft created successfully",
        article: result.article,
        revision: result.revision
      });
    } catch (err) {
      const statusCode = err.statusCode || 500;
      res.status(statusCode).json({
        error: err.message,
        details: err.details || null
      });
    }
  }

  async getDraftById(req, res) {
    try {
      const result = await articleService.getDraftById(req.user, req.params.id);
      res.json(result);
    } catch (err) {
      const statusCode = err.statusCode || 500;
      res.status(statusCode).json({ error: err.message });
    }
  }

  async updateDraft(req, res) {
    try {
      const result = await articleService.updateDraft(req.user, req.params.id, req.body);
      res.json({
        message: "Draft updated successfully",
        article: result.article,
        currentRevision: result.currentRevision
      });
    } catch (err) {
      const statusCode = err.statusCode || 500;
      res.status(statusCode).json({
        error: err.message,
        details: err.details || null
      });
    }
  }

  async createRevision(req, res) {
    try {
      const result = await articleService.createRevision(req.user, req.params.id, req.body);
      res.status(201).json({
        message: "Revision created successfully",
        article: result.article,
        revision: result.revision
      });
    } catch (err) {
      const statusCode = err.statusCode || 500;
      res.status(statusCode).json({
        error: err.message,
        details: err.details || null
      });
    }
  }

  async getMyArticles(req, res) {
    try {
      const result = await articleService.getMyArticles(req.user, req.query);
      res.json(result);
    } catch (err) {
      const statusCode = err.statusCode || 500;
      res.status(statusCode).json({
        error: err.message,
        details: err.details || null
      });
    }
  }

  async submitArticle(req, res) {
    try {
      const result = await articleService.submitArticle(req.user, req.params.id);
      res.json(result);
    } catch (err) {
      const statusCode = err.statusCode || 500;
      res.status(statusCode).json({
        valid: false,
        error: err.message,
        errors: err.details || [{ code: "SUBMISSION_FAILED", message: err.message }]
      });
    }
  }
}

module.exports = new ArticleController();

