// server/models/Organization.js

const mongoose = require("mongoose");
const {
  ALL_ORGANIZATION_STATUSES,
  ORGANIZATION_STATUSES,
  ALL_ORGANIZATION_VERIFICATION_STATUSES,
  ORGANIZATION_VERIFICATION_STATUSES
} = require("../domain/organizationStatus");

const OrganizationSchema = new mongoose.Schema(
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
    logo: {
      type: String,
      default: "",
      trim: true
    },
    logoMediaId: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    description: {
      type: String,
      required: true,
      trim: true
    },
    website: {
      type: String,
      default: "",
      trim: true
    },
    location: {
      type: String,
      default: "",
      trim: true
    },
    verificationStatus: {
      type: String,
      enum: ALL_ORGANIZATION_VERIFICATION_STATUSES,
      default: ORGANIZATION_VERIFICATION_STATUSES.PENDING,
      index: true
    },
    verifiedAt: {
      type: Date,
      default: null
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    verificationNotes: {
      type: String,
      default: "",
      trim: true
    },
    status: {
      type: String,
      enum: ALL_ORGANIZATION_STATUSES,
      default: ORGANIZATION_STATUSES.ACTIVE,
      index: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    }
  },
  {
    timestamps: true
  }
);

OrganizationSchema.index({ status: 1, verificationStatus: 1 });

module.exports = mongoose.model("Organization", OrganizationSchema);
