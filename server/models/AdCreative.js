// server/models/AdCreative.js

const mongoose = require("mongoose");
const { ALL_CREATIVE_TYPES, CREATIVE_TYPES } = require("../domain/creativeTypes");
const { ALL_CREATIVE_STATUSES, CREATIVE_STATUSES } = require("../domain/adStatuses");

const AdCreativeSchema = new mongoose.Schema(
  {
    advertiserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Advertiser",
      required: true,
      index: true
    },
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AdCampaign",
      index: true
    },
    type: {
      type: String,
      enum: ALL_CREATIVE_TYPES,
      default: CREATIVE_TYPES.IMAGE
    },
    headline: {
      type: String,
      required: true,
      trim: true
    },
    body: {
      type: String,
      trim: true
    },
    destinationUrl: {
      type: String,
      required: true,
      trim: true
    },
    mediaAssetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MediaAsset"
    },
    altText: {
      type: String,
      trim: true
    },
    dimensions: {
      width: { type: Number },
      height: { type: Number },
      aspectRatio: { type: String }
    },
    status: {
      type: String,
      enum: ALL_CREATIVE_STATUSES,
      default: CREATIVE_STATUSES.ACTIVE,
      index: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("AdCreative", AdCreativeSchema);
