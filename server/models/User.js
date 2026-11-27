const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true
  },
  password: {
    type: String,
    required: true
  },
  avatar: {
    type: String,
    default: ""
  },
  bio: {
    type: String,
    default: "",
    trim: true
  },
  location: {
    type: String,
    default: "",
    trim: true
  },
  slug: {
    type: String,
    default: "",
    trim: true,
    lowercase: true
  },
  isAdmin: {
    type: Boolean,
    default: false
  },
  role: {
    type: String,
    enum: ["writer", "moderator", "admin"],
    default: "writer"
  },
  trustTier: {
    type: String,
    enum: ["NEW", "TRUSTED"],
    default: "NEW"
  },
  trustStats: {
    totalApprovals: {
      type: Number,
      default: 0
    },
    totalRejections: {
      type: Number,
      default: 0
    },
    recentRejectionAt: {
      type: Date,
      default: null
    }
  },
  isBlocked: {
    type: Boolean,
    default: false
  },
  tokenVersion: {
    type: Number,
    default: 0
  }
}, { timestamps: true });

UserSchema.index({ slug: 1 }, { sparse: true });
UserSchema.index({ createdAt: -1 });
UserSchema.index({ role: 1, createdAt: -1 });

module.exports = mongoose.model('User', UserSchema);