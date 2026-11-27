// server/models/MediaAsset.js

const mongoose = require("mongoose");
const { ALL_MEDIA_USAGE_TYPES, MEDIA_USAGE_TYPES } = require("../domain/mediaUsageTypes");
const { ALL_MEDIA_LICENSE_TYPES, MEDIA_LICENSE_TYPES } = require("../domain/mediaLicenseTypes");
const { ALL_MEDIA_STATUSES, MEDIA_STATUS } = require("../domain/mediaStatus");

const MediaVariantSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    url: { type: String, required: true },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    sizeBytes: { type: Number, default: 0 },
    mimeType: { type: String, default: "image/webp" }
  },
  { _id: false }
);

const MediaRightsSchema = new mongoose.Schema(
  {
    licenseType: {
      type: String,
      enum: ALL_MEDIA_LICENSE_TYPES,
      default: MEDIA_LICENSE_TYPES.UNKNOWN
    },
    licenseUrl: {
      type: String,
      trim: true,
      default: ""
    },
    copyrightHolder: {
      type: String,
      trim: true,
      default: ""
    },
    sourceUrl: {
      type: String,
      trim: true,
      default: ""
    }
  },
  { _id: false }
);

const MediaAssetSchema = new mongoose.Schema(
  {
    storageProvider: {
      type: String,
      required: true,
      enum: ["r2", "s3", "local", "memory"],
      default: "local"
    },
    storageKey: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    publicUrl: {
      type: String,
      required: true,
      trim: true
    },
    originalFilename: {
      type: String,
      required: true,
      trim: true
    },
    mimeType: {
      type: String,
      required: true,
      trim: true
    },
    sizeBytes: {
      type: Number,
      required: true,
      min: 0
    },
    width: {
      type: Number,
      default: null
    },
    height: {
      type: Number,
      default: null
    },
    sha256: {
      type: String,
      required: true,
      index: true
    },

    // Content & Accessibility Attributes
    altText: {
      type: String,
      trim: true,
      default: ""
    },
    caption: {
      type: String,
      trim: true,
      default: ""
    },
    credit: {
      type: String,
      trim: true,
      default: ""
    },
    isDecorative: {
      type: Boolean,
      default: false
    },

    // Legal & Provenance Rights
    rights: {
      type: MediaRightsSchema,
      default: () => ({})
    },

    // Ownership & Context
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      default: null,
      index: true
    },

    usageType: {
      type: String,
      enum: ALL_MEDIA_USAGE_TYPES,
      default: MEDIA_USAGE_TYPES.ARTICLE_IMAGE
    },
    status: {
      type: String,
      enum: ALL_MEDIA_STATUSES,
      default: MEDIA_STATUS.ACTIVE,
      index: true
    },
    deletedAt: {
      type: Date,
      default: null
    },

    // Generated Responsive Variants
    variants: {
      original: { type: MediaVariantSchema, default: null },
      large: { type: MediaVariantSchema, default: null },
      medium: { type: MediaVariantSchema, default: null },
      thumbnail: { type: MediaVariantSchema, default: null },
      og: { type: MediaVariantSchema, default: null }
    }
  },
  {
    timestamps: true
  }
);

MediaAssetSchema.index({ uploadedBy: 1, status: 1, createdAt: -1 });
MediaAssetSchema.index({ organizationId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model("MediaAsset", MediaAssetSchema);
