// server/modules/aiAssistant/aiAssistant.validator.js

const { AI_TASK_NAMES } = require("./aiTasks");

const MAX_SOURCES = 30;
const MAX_SOURCE_CHARS = 500;
const SOURCE_FIELDS = ["title", "publisher", "author", "url", "citation", "note", "description"];

function validationError(message, details) {
  const err = new Error(message);
  err.statusCode = 400;
  err.details = details;
  return err;
}

function normalizeSource(source) {
  if (typeof source === "string") {
    return source.trim().slice(0, MAX_SOURCE_CHARS);
  }
  if (source && typeof source === "object") {
    return SOURCE_FIELDS
      .map((field) => (typeof source[field] === "string" ? source[field].trim() : ""))
      .filter(Boolean)
      .join(" | ")
      .slice(0, MAX_SOURCE_CHARS);
  }
  return "";
}

/**
 * Validates POST /api/ai/assist bodies.
 * @returns {{ task: string, text: string, sources: string[] }}
 */
function validateAssistRequest(body, config) {
  const data = body && typeof body === "object" ? body : {};

  if (typeof data.task !== "string" || !AI_TASK_NAMES.includes(data.task)) {
    throw validationError("A valid task is required.", [
      { code: "INVALID_TASK", message: `Task must be one of: ${AI_TASK_NAMES.join(", ")}.` }
    ]);
  }

  if (typeof data.text !== "string" || !data.text.trim()) {
    throw validationError("Text is required.", [{ code: "TEXT_REQUIRED", message: "Text is required." }]);
  }

  if (data.text.length > config.maxInputChars) {
    throw validationError(`Text exceeds the ${config.maxInputChars} character limit.`, [
      { code: "INPUT_TOO_LONG", message: "Text is too long.", limit: config.maxInputChars }
    ]);
  }

  if (data.sources !== undefined && !Array.isArray(data.sources)) {
    throw validationError("Sources must be an array.", [
      { code: "INVALID_SOURCES", message: "Sources must be an array." }
    ]);
  }

  if (Array.isArray(data.sources) && data.sources.length > MAX_SOURCES) {
    throw validationError(`At most ${MAX_SOURCES} sources can be checked at once.`, [
      { code: "TOO_MANY_SOURCES", message: "Too many sources.", limit: MAX_SOURCES }
    ]);
  }

  const sources = (data.sources || []).map(normalizeSource).filter(Boolean);

  return { task: data.task, text: data.text, sources };
}

module.exports = {
  validateAssistRequest,
  MAX_SOURCES,
  MAX_SOURCE_CHARS
};
