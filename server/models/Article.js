// server/models/Article.js

const mongoose = require("mongoose");
const { ALL_ARTICLE_STATUSES, ARTICLE_STATUSES } = require("../domain/articleStatus");
const { ALL_BYLINE_TYPES, BYLINE_TYPES } = require("../domain/bylineTypes");
const { ALL_VERIFICATION_STATES, VERIFICATION_STATES } = require("../domain/verificationStates");
const { ALL_TRUST_TIERS, DEFAULT_TRUST_TIER } = require("../domain/trustTiers");

const ArticleSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
      index: true
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: ALL_ARTICLE_STATUSES,
        message: "Status '{VALUE}' is not a valid article status."
      },
      default: ARTICLE_STATUSES.DRAFT,
      index: true
    },
    contributorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    // Public Byline Architecture
    publicBylineType: {
      type: String,
      enum: ALL_BYLINE_TYPES,
      default: BYLINE_TYPES.CONTRIBUTOR
    },
    publicBylineId: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: "publicBylineModel",
      default: null
    },
    publicBylineModel: {
      type: String,
      enum: ["User", "Organization"],
      default: "User"
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      default: null
    },

    // Version Pointers
    currentRevisionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ArticleRevision",
      default: null
    },
    publishedRevisionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ArticleRevision",
      default: null
    },

    // Verification & Trust
    verificationState: {
      type: String,
      enum: ALL_VERIFICATION_STATES,
      default: VERIFICATION_STATES.UNVERIFIED,
      lowercase: true
    },
    trustTierAtSubmission: {
      type: String,
      enum: ALL_TRUST_TIERS,
      default: DEFAULT_TRUST_TIER
    },

    // Moderation & SLA
    moderatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    slaDeadline: {
      type: Date,
      default: null
    },

    // Classification & Media
    tags: {
      type: [String],
      default: []
    },
    coverMediaId: {
      type: String,
      default: "",
      trim: true
    },

    // SEO Metadata
    seo: {
      metaTitle: {
        type: String,
        default: "",
        trim: true
      },
      metaDescription: {
        type: String,
        default: "",
        trim: true
      },
      canonicalOverride: {
        type: String,
        default: "",
        trim: true
      }
    },

    // Publication Timestamps
    publishedAt: {
      type: Date,
      default: null,
      index: true
    },
    lastPublicUpdateAt: {
      type: Date,
      default: null
    },

    // Commercial Publication Eligibility (Phase 8 Part 12 & 13)
    // Separate from editorial status: controls whether plan capacity permits publication
    publicationEligibility: {
      allowed: {
        type: Boolean,
        default: true
      },
      reason: {
        type: String,
        default: null
      }
    },

    // Legacy Blog Compatibility Pointer
    legacy: {
      sourceType: {
        type: String,
        default: null
      },
      legacyBlogId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Blog",
        default: null
      }
    }
  },
  {
    timestamps: true
  }
);

// Compound and Secondary Indexes
ArticleSchema.index({ status: 1, slaDeadline: 1 });
ArticleSchema.index({ "legacy.legacyBlogId": 1 }, { sparse: true });
ArticleSchema.index({ status: 1, publishedAt: -1 });
ArticleSchema.index({ categoryId: 1, status: 1, publishedAt: -1 });
ArticleSchema.index({ status: 1, lastPublicUpdateAt: -1 });
ArticleSchema.index({ organizationId: 1, status: 1, publishedAt: -1 });
ArticleSchema.index({ contributorId: 1, status: 1, publishedAt: -1 });

module.exports = mongoose.model("Article", ArticleSchema);
