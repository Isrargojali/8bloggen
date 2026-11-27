// server/routes/health.js

const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();
const { config } = require("../config/env");

/**
 * GET /api/health
 * Lightweight liveness probe for load balancers and container supervisors.
 */
router.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "8bloggen-api",
    timestamp: new Date().toISOString(),
    environment: config.env
  });
});

/**
 * GET /api/ready
 * Readiness probe verifying essential runtime dependencies (MongoDB connection).
 */
router.get("/ready", (req, res) => {
  const isDbConnected = Boolean(
    mongoose.connection && mongoose.connection.readyState === 1
  );

  const response = {
    status: isDbConnected ? "ready" : "not_ready",
    dependencies: {
      database: isDbConnected ? "ok" : "disconnected",
      mediaProvider: config.media.provider
    }
  };

  if (!isDbConnected) {
    return res.status(503).json(response);
  }

  res.json(response);
});

module.exports = router;
