// server/models/ArticleRevision.js

const mongoose = require("mongoose");
const crypto = require("crypto");
const { ALL_SOURCE_TYPES, SOURCE_TYPES } = require("../domain/sourceTypes");
const { ALL_VERIFICATION_STATES, VERIFICATION_STATES } = require("../domain/verificationStates");

const SourceSchema = new mongoose.Schema(
  {
    sourceId: {
      type: String,
      required: true,
      default: () => crypto.randomUUID()
    },
    type: {
      type: String,
      required: true,
      enum: {
        values: ALL_SOURCE_TYPES,
        message: "Source type '{VALUE}' must be either 'web' or 'oral'."
      }
    },

    // Web Source Fields
    title: {
      type: String,
      trim: true,
      default: ""
    },
    url: {
      type: String,
      trim: true,
      default: ""
    },
    publisher: {
      type: String,
      trim: true,
      default: ""
    },
    author: {
      type: String,
      trim: true,
      default: ""
    },
    publicationDate: {
      type: String,
      trim: true,
      default: ""
    },
    accessedDate: {
      type: Date,
      default: Date.now
    },

    // Oral / Local Source Fields
    personName: {
      type: String,
      trim: true,
      default: ""
    },
    role: {
      type: String,
      trim: true,
      default: ""
    },
    interviewDate: {
      type: String,
      trim: true,
      default: ""
    },
    location: {
      type: String,
      trim: true,
      default: ""
    },
    notes: {
      type: String,
      trim: true,
      default: ""
    },
    documentedByContributorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    // Source-level verification
    verificationState: {
      type: String,
      enum: ALL_VERIFICATION_STATES,
      default: VERIFICATION_STATES.UNVERIFIED,
      lowercase: true
    },
    lastCheckedAt: {
      type: Date,
      default: null
    }
  },
  { _id: false }
);

const ArticleRevisionSchema = new mongoose.Schema(
  {
    articleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Article",
      required: true,
      index: true
    },
    revisionNumber: {
      type: Number,
      required: true,
      min: 1
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    summary: {
      type: String,
      default: "",
      trim: true
    },
    contentHTML: {
      type: String,
      required: true
    },
    sources: {
      type: [SourceSchema],
      default: []
    },
    contributorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    changeNote: {
      type: String,
      default: "Initial draft",
      trim: true
    },
    verificationStatus: {
      type: String,
      enum: ALL_VERIFICATION_STATES,
      default: VERIFICATION_STATES.UNVERIFIED,
      lowercase: true
    },
    automatedCheckResult: {
      checkedAt: { type: Date, default: null },
      passed: { type: Boolean, default: null },
      flags: { type: [String], default: [] }
    }
  },
  {
    timestamps: { createdAt: true, updatedAt: false }
  }
);

// Unique compound index: only one revision number per article
ArticleRevisionSchema.index({ articleId: 1, revisionNumber: 1 }, { unique: true });
ArticleRevisionSchema.index({ articleId: 1, createdAt: -1 });
ArticleRevisionSchema.index({ title: "text", summary: "text" });

module.exports = mongoose.model("ArticleRevision", ArticleRevisionSchema);
