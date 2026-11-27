// server/models/AdCampaign.js

const mongoose = require("mongoose");
const { ALL_CAMPAIGN_STATUSES, CAMPAIGN_STATUSES } = require("../domain/adStatuses");
const { ALL_AD_PLACEMENTS } = require("../domain/adPlacements");
const { ALL_PRICING_MODELS, PRICING_MODELS } = require("../domain/pricingModels");

const AdCampaignSchema = new mongoose.Schema(
  {
    advertiserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Advertiser",
      required: true,
      index: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    status: {
      type: String,
      enum: ALL_CAMPAIGN_STATUSES,
      default: CAMPAIGN_STATUSES.DRAFT,
      index: true
    },
    startAt: {
      type: Date,
      required: true,
      index: true
    },
    endAt: {
      type: Date,
      required: true,
      index: true
    },
    placements: [
      {
        type: String,
        enum: ALL_AD_PLACEMENTS
      }
    ],
    creativeIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "AdCreative"
      }
    ],
    targeting: {
      categories: [
        {
          type: String,
          trim: true
        }
      ],
      placements: [
        {
          type: String,
          enum: ALL_AD_PLACEMENTS
        }
      ]
    },
    priority: {
      type: Number,
      min: 1,
      max: 10,
      default: 5,
      index: true
    },
    disclosureLabel: {
      type: String,
      default: "Advertisement",
      trim: true
    },
    pricingModel: {
      type: String,
      enum: ALL_PRICING_MODELS,
      default: PRICING_MODELS.FLAT
    },
    rate: {
      type: Number,
      default: 0
    },
    currency: {
      type: String,
      default: "PKR",
      trim: true
    },
    notes: {
      type: String,
      trim: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }
  },
  {
    timestamps: true
  }
);

AdCampaignSchema.index({ status: 1, startAt: 1, endAt: 1, priority: -1 });

module.exports = mongoose.model("AdCampaign", AdCampaignSchema);
