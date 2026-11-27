// server/models/ContactMessage.js

const mongoose = require("mongoose");

const VALID_REASONS = [
  "General",
  "Corrections",
  "Contribution",
  "Organisation",
  "General enquiry",
  "Article correction",
  "Contribution help",
  "Organization enquiry",
  "Organisation enquiry",
  "Technical issue",
  "general",
  "correction",
  "corrections",
  "contribution",
  "organization",
  "organisation",
  "technical"
];

const contactMessageSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [1, "Name must not be empty"],
      maxlength: [100, "Name must not exceed 100 characters"]
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      trim: true,
      lowercase: true,
      maxlength: [255, "Email must not exceed 255 characters"]
    },
    reason: {
      type: String,
      required: [true, "Reason is required"],
      trim: true,
      enum: {
        values: VALID_REASONS,
        message: "Invalid reason selected"
      }
    },
    articleUrl: {
      type: String,
      trim: true,
      default: "",
      maxlength: [1000, "Article link must not exceed 1000 characters"]
    },
    message: {
      type: String,
      required: [true, "Message is required"],
      trim: true,
      minlength: [20, "Message must be at least 20 characters"],
      maxlength: [5000, "Message must not exceed 5000 characters"]
    },
    status: {
      type: String,
      enum: ["unread", "read", "resolved", "archived", "UNREAD", "READ", "RESOLVED", "ARCHIVED"],
      default: "unread",
      index: true
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    lastStatusChangedAt: {
      type: Date,
      default: null
    },
    ipAddress: {
      type: String,
      trim: true,
      default: ""
    },
    userAgent: {
      type: String,
      trim: true,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

contactMessageSchema.index({ createdAt: -1 });
contactMessageSchema.index({ status: 1, createdAt: -1 });
contactMessageSchema.index({ reason: 1, createdAt: -1 });

module.exports = mongoose.model("ContactMessage", contactMessageSchema);
