// server/models/OrganizationEvent.js

const mongoose = require("mongoose");
const { ALL_ORGANIZATION_EVENT_ACTIONS } = require("../domain/organizationEventActions");

const OrganizationEventSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true
    },
    actorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    action: {
      type: String,
      required: true,
      enum: ALL_ORGANIZATION_EVENT_ACTIONS,
      index: true
    },
    previousState: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    newState: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    targetUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    reason: {
      type: String,
      default: "",
      trim: true
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
      index: true
    }
  },
  {
    timestamps: false
  }
);

OrganizationEventSchema.index({ organizationId: 1, createdAt: -1 });

module.exports = mongoose.model("OrganizationEvent", OrganizationEventSchema);
