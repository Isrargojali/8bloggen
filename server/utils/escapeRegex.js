// server/utils/escapeRegex.js

/**
 * Escapes characters with special meaning in regular expressions.
 * Ensures user query strings can be safely interpolated into RegExp objects without ReDoS or syntax errors.
 * 
 * @param {string} string - The raw string to escape.
 * @returns {string} The regex-safe escaped string.
 */
function escapeRegex(string) {
  if (typeof string !== "string") return "";
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

module.exports = { escapeRegex };
