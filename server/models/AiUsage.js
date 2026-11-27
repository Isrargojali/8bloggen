// server/models/AiUsage.js
const mongoose = require("mongoose");

/**
 * Per-user daily AI assistant usage counter.
 * One document per (userId, UTC day). Incremented atomically by the AI usage service.
 * Documents expire automatically ~40 days after the day they were created.
 */
const AiUsageSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    day: {
      type: String, // "YYYY-MM-DD" (UTC)
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/
    },
    count: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    timestamps: true
  }
);

AiUsageSchema.index({ userId: 1, day: 1 }, { unique: true });
AiUsageSchema.index({ createdAt: 1 }, { expireAfterSeconds: 40 * 24 * 60 * 60 });

module.exports = mongoose.model("AiUsage", AiUsageSchema);
