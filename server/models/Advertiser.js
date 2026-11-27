// server/models/Advertiser.js

const mongoose = require("mongoose");
const { ALL_ADVERTISER_STATUSES, ADVERTISER_STATUSES } = require("../domain/adStatuses");

const AdvertiserSchema = new mongoose.Schema(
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
      trim: true,
      index: true
    },
    website: {
      type: String,
      trim: true
    },
    contactName: {
      type: String,
      trim: true
    },
    contactEmail: {
      type: String,
      trim: true,
      lowercase: true
    },
    status: {
      type: String,
      enum: ALL_ADVERTISER_STATUSES,
      default: ADVERTISER_STATUSES.ACTIVE,
      index: true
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

module.exports = mongoose.model("Advertiser", AdvertiserSchema);
