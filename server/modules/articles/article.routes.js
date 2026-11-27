// server/modules/articles/article.routes.js

const express = require("express");
const router = express.Router();
const articleController = require("./article.controller");
const authMiddleware = require("../../middleware/authMiddleware");

// All draft creation, retrieval, and revision endpoints require authentication
router.post("/", authMiddleware, (req, res) => articleController.createDraft(req, res));
router.get("/mine", authMiddleware, (req, res) => articleController.getMyArticles(req, res));
router.get("/:id", authMiddleware, (req, res) => articleController.getDraftById(req, res));
router.patch("/:id", authMiddleware, (req, res) => articleController.updateDraft(req, res));
router.post("/:id/revisions", authMiddleware, (req, res) => articleController.createRevision(req, res));
router.post("/:id/submit", authMiddleware, (req, res) => articleController.submitArticle(req, res));

module.exports = router;
