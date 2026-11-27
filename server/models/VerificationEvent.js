// server/models/VerificationEvent.js

const mongoose = require("mongoose");

const VERIFICATION_STAGES = Object.freeze({
  STAGE_0_STRUCTURAL: "STAGE_0_STRUCTURAL",
  STAGE_1_REACHABILITY: "STAGE_1_REACHABILITY",
  STAGE_2_CLAIM_SUPPORT: "STAGE_2_CLAIM_SUPPORT"
});

const VERIFICATION_EVENT_STATUSES = Object.freeze({
  PASSED: "PASSED",
  FAILED: "FAILED",
  SKIPPED: "SKIPPED",
  UNCERTAIN: "UNCERTAIN"
});

const VerificationEventSchema = new mongoose.Schema(
  {
    articleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Article",
      required: true,
      index: true
    },
    revisionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ArticleRevision",
      required: true,
      index: true
    },
    sourceId: {
      type: String,
      default: ""
    },
    stage: {
      type: String,
      required: true,
      enum: Object.values(VERIFICATION_STAGES)
    },
    status: {
      type: String,
      required: true,
      enum: Object.values(VERIFICATION_EVENT_STATUSES)
    },
    inputSummary: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    result: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    triggeredBy: {
      type: String,
      default: "SYSTEM"
    }
  },
  {
    timestamps: { createdAt: true, updatedAt: false } // Immutable audit record
  }
);

VerificationEventSchema.index({ articleId: 1, createdAt: -1 });

const VerificationEvent = mongoose.model("VerificationEvent", VerificationEventSchema);
VerificationEvent.VERIFICATION_STAGES = VERIFICATION_STAGES;
VerificationEvent.VERIFICATION_EVENT_STATUSES = VERIFICATION_EVENT_STATUSES;

module.exports = VerificationEvent;
