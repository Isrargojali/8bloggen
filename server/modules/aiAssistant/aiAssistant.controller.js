// server/modules/aiAssistant/aiAssistant.controller.js

const aiAssistantService = require("./aiAssistant.service");

/**
 * Error responses follow the article controller convention: { error, details }.
 * Unexpected errors return a generic message; error objects are never logged in full
 * because provider/axios errors can carry the request body (the user's text).
 */
function sendError(res, err, fallbackMessage) {
  const statusCode = err && err.statusCode ? err.statusCode : 500;
  if (statusCode >= 500 && !(err && err.statusCode)) {
    console.error(`[ai-assistant] ${fallbackMessage} (${(err && err.code) || "no-code"})`);
  }
  res.status(statusCode).json({
    error: err && err.statusCode ? err.message : fallbackMessage,
    details: (err && err.details) || null
  });
}

class AiAssistantController {
  async getStatus(req, res) {
    try {
      const result = await aiAssistantService.getStatus(req.user);
      res.json(result);
    } catch (err) {
      sendError(res, err, "Failed to retrieve AI assistant status.");
    }
  }

  async assist(req, res) {
    try {
      const result = await aiAssistantService.assist(req.user, req.body);
      res.json(result);
    } catch (err) {
      sendError(res, err, "AI assistant request failed.");
    }
  }
}

module.exports = new AiAssistantController();
