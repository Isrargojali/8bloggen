// server/models/Category.js

const mongoose = require("mongoose");
const { CONTROLLED_CATEGORY_KEYS } = require("../domain/categoryKeys");

const CategorySchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      enum: {
        values: CONTROLLED_CATEGORY_KEYS,
        message: "Category key '{VALUE}' is not one of the six controlled Gilgit-Baltistan categories."
      },
      trim: true,
      lowercase: true
    },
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
    description: {
      type: String,
      default: "",
      trim: true
    },
    displayOrder: {
      type: Number,
      required: true,
      default: 0
    },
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
      }
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

// Indexes
CategorySchema.index({ displayOrder: 1 });
CategorySchema.index({ isActive: 1, displayOrder: 1 });

module.exports = mongoose.model("Category", CategorySchema);
