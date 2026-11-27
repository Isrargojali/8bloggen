// server/models/AdImpression.js

const mongoose = require("mongoose");

const AdImpressionSchema = new mongoose.Schema(
  {
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AdCampaign",
      required: true,
      index: true
    },
    creativeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AdCreative",
      required: true,
      index: true
    },
    placement: {
      type: String,
      required: true,
      index: true
    },
    articleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Article"
    },
    categoryId: {
      type: String
    },
    occurredAt: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  {
    timestamps: false
  }
);

AdImpressionSchema.index({ campaignId: 1, occurredAt: -1 });
AdImpressionSchema.index({ creativeId: 1, occurredAt: -1 });

module.exports = mongoose.model("AdImpression", AdImpressionSchema);
