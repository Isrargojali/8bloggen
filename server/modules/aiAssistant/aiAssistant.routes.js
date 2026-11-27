// server/modules/aiAssistant/aiAssistant.routes.js

/**
 * AI Writing Assistant routes (mounted at /api/ai).
 *
 * The feature flag is checked BEFORE authentication so that, when the assistant is
 * off, these endpoints do nothing else:
 *   GET  /status -> { enabled: false }
 *   POST /assist -> 404
 */

const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();
const authMiddleware = require("../../middleware/authMiddleware");
const { requirePlatformRole } = require("../../middleware/roleMiddleware");
const aiAssistantController = require("./aiAssistant.controller");
const { isAssistantEnabled, PER_MINUTE_LIMIT } = require("./aiAssistant.config");

// Writers and moderators (platform admins always pass requirePlatformRole)
const requireWriter = requirePlatformRole("writer", "moderator");

// Per-user per-minute limit (keyed by authenticated user id, not IP). Disabled in tests like index.js limiters.
const perUserMinuteLimiter =
  process.env.NODE_ENV === "test"
    ? (req, res, next) => next()
    : rateLimit({
        windowMs: 60 * 1000,
        max: PER_MINUTE_LIMIT,
        standardHeaders: true,
        legacyHeaders: false,
        keyGenerator: (req) => `ai-user:${req.user && (req.user.id || req.user._id)}`,
        message: {
          error: "Too many AI assistant requests. Please wait a minute and try again.",
          details: [{ code: "AI_RATE_LIMITED" }]
        }
      });

function statusWhenDisabled(req, res, next) {
  if (!isAssistantEnabled()) {
    return res.json({ enabled: false });
  }
  return next();
}

function notFoundWhenDisabled(req, res, next) {
  if (!isAssistantEnabled()) {
    return res.status(404).json({ error: "Not found.", details: null });
  }
  return next();
}

router.get("/status", statusWhenDisabled, authMiddleware, requireWriter, (req, res) =>
  aiAssistantController.getStatus(req, res)
);

router.post("/assist", notFoundWhenDisabled, authMiddleware, requireWriter, perUserMinuteLimiter, (req, res) =>
  aiAssistantController.assist(req, res)
);

module.exports = router;
