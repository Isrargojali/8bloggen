// server/models/AdClick.js

const mongoose = require("mongoose");

const AdClickSchema = new mongoose.Schema(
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

AdClickSchema.index({ campaignId: 1, occurredAt: -1 });
AdClickSchema.index({ creativeId: 1, occurredAt: -1 });

module.exports = mongoose.model("AdClick", AdClickSchema);
