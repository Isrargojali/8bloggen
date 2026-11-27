// server/models/Plan.js

const mongoose = require("mongoose");
const { ALL_PLAN_TYPES, PLAN_TYPES } = require("../domain/planTypes");

const PlanSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    type: {
      type: String,
      enum: ALL_PLAN_TYPES,
      required: true,
      index: true
    },
    price: {
      type: Number,
      required: true,
      default: 0,
      min: 0
    },
    currency: {
      type: String,
      default: "PKR",
      uppercase: true,
      trim: true
    },
    billingPeriod: {
      type: String,
      enum: ["MONTHLY", "YEARLY", "LIFETIME"],
      default: "MONTHLY"
    },
    limits: {
      publishedArticles: {
        type: Number,
        required: true,
        default: 1
      },
      articlesPerMonth: {
        type: Number,
        default: 1
      },
      imagesPerArticle: {
        type: Number,
        required: true,
        default: 3
      },
      totalStorageBytes: {
        type: Number,
        required: true,
        default: 104857600 // 100 MB default
      },
      organizationSeats: {
        type: Number,
        default: null // null for personal plans
      }
    },
    features: {
      type: [String],
      default: []
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true
    },
    displayOrder: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

PlanSchema.index({ type: 1, isActive: 1, displayOrder: 1 });

module.exports = mongoose.model("Plan", PlanSchema);
