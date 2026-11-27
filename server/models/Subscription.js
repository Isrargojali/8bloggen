// server/models/Subscription.js

const mongoose = require("mongoose");
const { ALL_SUBSCRIPTION_STATUSES, SUBSCRIPTION_STATUSES } = require("../domain/subscriptionStatuses");

const SubscriptionSchema = new mongoose.Schema(
  {
    entityType: {
      type: String,
      enum: ["USER", "ORGANIZATION"],
      required: true,
      index: true
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true
    },
    planId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Plan",
      required: true,
      index: true
    },
    status: {
      type: String,
      enum: ALL_SUBSCRIPTION_STATUSES,
      default: SUBSCRIPTION_STATUSES.ACTIVE,
      index: true
    },
    currentPeriodStart: {
      type: Date,
      default: Date.now
    },
    currentPeriodEnd: {
      type: Date,
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    },
    billingProvider: {
      type: String,
      default: "noop"
    },
    externalSubscriptionId: {
      type: String,
      default: null
    }
  },
  {
    timestamps: true
  }
);

SubscriptionSchema.index({ entityType: 1, entityId: 1 }, { unique: true });

module.exports = mongoose.model("Subscription", SubscriptionSchema);
