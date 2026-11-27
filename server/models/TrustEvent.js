// server/models/TrustEvent.js

const mongoose = require("mongoose");
const { ALL_TRUST_TIERS } = require("../domain/trustTiers");

const TRUST_EVENT_TYPES = Object.freeze({
  APPROVAL: "APPROVAL",
  REJECTION: "REJECTION",
  UPGRADE: "UPGRADE",
  DOWNGRADE: "DOWNGRADE",
  MANUAL_OVERRIDE: "MANUAL_OVERRIDE"
});

const TrustEventSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    articleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Article",
      default: null
    },
    eventType: {
      type: String,
      required: true,
      enum: Object.values(TRUST_EVENT_TYPES)
    },
    previousTier: {
      type: String,
      enum: ALL_TRUST_TIERS,
      required: true
    },
    newTier: {
      type: String,
      enum: ALL_TRUST_TIERS,
      required: true
    },
    moderatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    reason: {
      type: String,
      required: true,
      trim: true
    }
  },
  {
    timestamps: { createdAt: true, updatedAt: false } // Immutable audit record
  }
);

TrustEventSchema.index({ userId: 1, createdAt: -1 });

const TrustEvent = mongoose.model("TrustEvent", TrustEventSchema);
TrustEvent.TRUST_EVENT_TYPES = TRUST_EVENT_TYPES;

module.exports = TrustEvent;
