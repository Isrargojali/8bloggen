// server/middleware/requestId.js

const crypto = require("crypto");

/**
 * Assigns or propagates a unique Request ID for every incoming HTTP transaction.
 * Header: X-Request-ID
 */
function requestId(req, res, next) {
  const incomingId = req.headers["x-request-id"];
  const id = incomingId && typeof incomingId === "string" && incomingId.length <= 64
    ? incomingId
    : crypto.randomUUID();

  req.id = id;
  res.setHeader("X-Request-ID", id);
  next();
}

module.exports = requestId;
