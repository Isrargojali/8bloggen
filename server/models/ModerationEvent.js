// server/models/ModerationEvent.js

const mongoose = require("mongoose");

const MODERATION_ACTIONS = Object.freeze({
  APPROVE: "APPROVE",
  REQUEST_CHANGES: "REQUEST_CHANGES",
  REJECT: "REJECT",
  ESCALATE: "ESCALATE",
  ASSIGN: "ASSIGN"
});

const FeedbackItemSchema = new mongoose.Schema(
  {
    section: {
      type: String,
      required: true,
      trim: true
    },
    issue: {
      type: String,
      required: true,
      trim: true
    },
    suggestion: {
      type: String,
      required: true,
      trim: true
    }
  },
  { _id: false }
);

const ModerationEventSchema = new mongoose.Schema(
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
    moderatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    action: {
      type: String,
      required: true,
      enum: Object.values(MODERATION_ACTIONS)
    },
    previousStatus: {
      type: String,
      required: true
    },
    newStatus: {
      type: String,
      required: true
    },
    structuredFeedback: {
      type: [FeedbackItemSchema],
      default: []
    },
    internalNote: {
      type: String,
      default: "",
      trim: true
    }
  },
  {
    timestamps: { createdAt: true, updatedAt: false } // Immutable audit record
  }
);

ModerationEventSchema.index({ articleId: 1, createdAt: -1 });
ModerationEventSchema.index({ moderatorId: 1, createdAt: -1 });

const ModerationEvent = mongoose.model("ModerationEvent", ModerationEventSchema);
ModerationEvent.MODERATION_ACTIONS = MODERATION_ACTIONS;

module.exports = ModerationEvent;
