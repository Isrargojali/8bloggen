// server/middleware/databaseReady.js

const mongoose = require("mongoose");

/**
 * Database Availability Middleware (Phase 10.17)
 * 
 * Intercepts requests to database-dependent endpoints during connection delays
 * or runtime outages. Fails fast with HTTP 503 Service Unavailable instead of
 * allowing queries to hang in Mongoose's internal operation buffer until timeout.
 */
function isDbAvailable(req) {
  // 1. Explicit outage simulation flag for testing
  if (req?.app?.locals?.simulateDbOutage || mongoose.connection?._forceOutage) {
    return false;
  }

  // 2. Active connected state (readyState 1 === connected)
  if (mongoose.connection && mongoose.connection.readyState === 1) {
    return true;
  }

  // 3. In test mode: allow mock-driven test suites to proceed unless an outage was flagged
  if (process.env.NODE_ENV === "test") {
    if (mongoose.connection?._testOutageActive) {
      return false;
    }
    return true;
  }

  // 4. In development and production: strictly require readyState === 1
  return false;
}

function databaseReady(req, res, next) {
  if (isDbAvailable(req)) {
    return next();
  }

  const reqId = req.id || "unknown";
  res.set("Retry-After", "5");
  return res.status(503).json({
    error: "Database service is temporarily unavailable. Please try again shortly.",
    requestId: reqId
  });
}

module.exports = {
  databaseReady,
  isDbAvailable
};
