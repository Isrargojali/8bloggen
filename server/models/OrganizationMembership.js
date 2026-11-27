// server/models/OrganizationMembership.js

const mongoose = require("mongoose");
const { ALL_ORGANIZATION_ROLES } = require("../domain/organizationRoles");
const {
  ALL_MEMBERSHIP_STATUSES,
  MEMBERSHIP_STATUSES
} = require("../domain/organizationStatus");

const OrganizationMembershipSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    role: {
      type: String,
      required: true,
      enum: ALL_ORGANIZATION_ROLES
    },
    status: {
      type: String,
      required: true,
      enum: ALL_MEMBERSHIP_STATUSES,
      default: MEMBERSHIP_STATUSES.ACTIVE,
      index: true
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    joinedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

OrganizationMembershipSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
OrganizationMembershipSchema.index({ userId: 1, status: 1 });
OrganizationMembershipSchema.index({ organizationId: 1, status: 1 });

module.exports = mongoose.model("OrganizationMembership", OrganizationMembershipSchema);
