// server/models/ContactSubmissionLog.js

const mongoose = require("mongoose");

/**
 * Submissions Log Schema
 * Durable storage for tracking contact submission frequency per client IP
 * across rolling time windows. Survives server restarts and container recreations.
 *
 * Privacy Note: IP addresses are stored strictly for rate-limiting calculations.
 * Access is restricted to internal service logic (no public API read endpoints exist).
 */
const contactSubmissionLogSchema = new mongoose.Schema(
  {
    ip: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    was_spam: {
      type: Boolean,
      default: false,
      required: true
    },
    created_at: {
      type: Date,
      default: Date.now,
      required: true
    }
  },
  {
    timestamps: false,
    versionKey: false
  }
);

// Compound index on (ip, created_at) for efficient rolling window queries
contactSubmissionLogSchema.index({ ip: 1, created_at: -1 });

// Secondary TTL index: 24-hour expiration safety net alongside opportunistic cleanup
contactSubmissionLogSchema.index({ created_at: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

module.exports = mongoose.model("ContactSubmissionLog", contactSubmissionLogSchema);
