// server/models/SubscriptionEvent.js

const mongoose = require("mongoose");

const SubscriptionEventSchema = new mongoose.Schema(
  {
    subscriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subscription",
      required: true,
      index: true
    },
    entityType: {
      type: String,
      enum: ["USER", "ORGANIZATION"],
      required: true
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true
    },
    actorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    action: {
      type: String,
      enum: ["CREATED", "PLAN_ASSIGNED", "PLAN_CHANGED", "CANCELLED", "REACTIVATED"],
      required: true
    },
    previousPlanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Plan",
      default: null
    },
    newPlanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Plan",
      required: true
    },
    reason: {
      type: String,
      default: "",
      trim: true
    }
  },
  {
    timestamps: { createdAt: true, updatedAt: false }
  }
);

SubscriptionEventSchema.index({ entityId: 1, createdAt: -1 });
SubscriptionEventSchema.index({ subscriptionId: 1, createdAt: -1 });

module.exports = mongoose.model("SubscriptionEvent", SubscriptionEventSchema);
