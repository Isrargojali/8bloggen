// server/services/organizationService.js

const Organization = require("../models/Organization");
const OrganizationMembership = require("../models/OrganizationMembership");
const OrganizationEvent = require("../models/OrganizationEvent");
const User = require("../models/User");
const { generateUniqueSlug } = require("./slugService");
const {
  ORGANIZATION_ROLES,
  isValidOrgRole
} = require("../domain/organizationRoles");
const {
  ORGANIZATION_STATUSES,
  ORGANIZATION_VERIFICATION_STATUSES,
  MEMBERSHIP_STATUSES
} = require("../domain/organizationStatus");
const { ORGANIZATION_EVENT_ACTIONS } = require("../domain/organizationEventActions");

class OrganizationService {
  /**
   * Create a new organization and assign creator as initial OWNER
   */
  async createOrganization(data, user) {
    if (!data.name || !data.name.trim()) {
      const err = new Error("Organization name is required.");
      err.statusCode = 400;
      throw err;
    }

    if (!data.description || !data.description.trim()) {
      const err = new Error("Organization description is required.");
      err.statusCode = 400;
      throw err;
    }

    const userId = user.id || user._id;

    // Generate unique slug
    const slug = await generateUniqueSlug(data.name, async (s) => {
      const exists = await Organization.exists({ slug: s });
      return !!exists;
    });

    const organization = new Organization({
      name: data.name.trim(),
      slug,
      description: data.description.trim(),
      website: data.website ? data.website.trim() : "",
      location: data.location ? data.location.trim() : "",
      logo: data.logo ? data.logo.trim() : "",
      verificationStatus: ORGANIZATION_VERIFICATION_STATUSES.PENDING,
      status: ORGANIZATION_STATUSES.ACTIVE,
      createdBy: userId
    });

    await organization.save();

    // Assign creator as first OWNER
    const membership = new OrganizationMembership({
      organizationId: organization._id,
      userId,
      role: ORGANIZATION_ROLES.OWNER,
      status: MEMBERSHIP_STATUSES.ACTIVE,
      joinedAt: new Date()
    });

    await membership.save();

    // Record immutable audit event
    await OrganizationEvent.create({
      organizationId: organization._id,
      actorUserId: userId,
      action: ORGANIZATION_EVENT_ACTIONS.CREATED,
      newState: {
        name: organization.name,
        slug: organization.slug,
        verificationStatus: organization.verificationStatus,
        status: organization.status
      }
    });

    return { organization, membership };
  }

  /**
   * Get all active organizations that the user belongs to
   */
  async getMemberOrganizations(userId) {
    const memberships = await OrganizationMembership.find({
      userId,
      status: MEMBERSHIP_STATUSES.ACTIVE
    })
      .populate("organizationId")
      .sort({ createdAt: -1 });

    return memberships
      .filter((m) => m.organizationId && m.organizationId.status === ORGANIZATION_STATUSES.ACTIVE)
      .map((m) => ({
        _id: m.organizationId._id,
        name: m.organizationId.name,
        slug: m.organizationId.slug,
        logo: m.organizationId.logo,
        description: m.organizationId.description,
        website: m.organizationId.website,
        location: m.organizationId.location,
        verificationStatus: m.organizationId.verificationStatus,
        role: m.role,
        joinedAt: m.joinedAt
      }));
  }

  /**
   * Get single organization details for an active member or admin
   */
  async getOrganizationById(orgId, userId, isAdmin = false) {
    const organization = await Organization.findById(orgId);
    if (!organization) {
      const err = new Error("Organization not found.");
      err.statusCode = 404;
      throw err;
    }

    const membership = await OrganizationMembership.findOne({
      organizationId: orgId,
      userId,
      status: MEMBERSHIP_STATUSES.ACTIVE
    });

    if (!membership && !isAdmin) {
      const err = new Error("Access denied. You do not hold an active membership in this organization.");
      err.statusCode = 403;
      throw err;
    }

    const memberCount = await OrganizationMembership.countDocuments({
      organizationId: orgId,
      status: MEMBERSHIP_STATUSES.ACTIVE
    });

    return {
      organization,
      membershipRole: membership ? membership.role : null,
      memberCount
    };
  }

  /**
   * Update organization profile (OWNER only)
   */
  async updateOrganization(orgId, data, user) {
    const organization = await Organization.findById(orgId);
    if (!organization) {
      const err = new Error("Organization not found.");
      err.statusCode = 404;
      throw err;
    }

    const previousState = {
      name: organization.name,
      description: organization.description,
      website: organization.website,
      location: organization.location,
      logo: organization.logo
    };

    if (data.name && data.name.trim()) organization.name = data.name.trim();
    if (data.description && data.description.trim()) organization.description = data.description.trim();
    if (data.website !== undefined) organization.website = data.website.trim();
    if (data.location !== undefined) organization.location = data.location.trim();
    if (data.logo !== undefined) organization.logo = data.logo.trim();

    await organization.save();

    await OrganizationEvent.create({
      organizationId: organization._id,
      actorUserId: user.id || user._id,
      action: ORGANIZATION_EVENT_ACTIONS.PROFILE_UPDATED,
      previousState,
      newState: {
        name: organization.name,
        description: organization.description,
        website: organization.website,
        location: organization.location,
        logo: organization.logo
      }
    });

    return organization;
  }

  /**
   * Get all members of an organization
   */
  async getMembers(orgId) {
    const memberships = await OrganizationMembership.find({
      organizationId: orgId,
      status: { $ne: MEMBERSHIP_STATUSES.REMOVED }
    })
      .populate("userId", "_id name email avatar bio")
      .sort({ createdAt: 1 });

    return memberships.map((m) => ({
      _id: m._id,
      userId: m.userId?._id,
      name: m.userId?.name || "Unknown Contributor",
      email: m.userId?.email || "",
      avatar: m.userId?.avatar || "",
      bio: m.userId?.bio || "",
      role: m.role,
      status: m.status,
      joinedAt: m.joinedAt || m.createdAt
    }));
  }

  /**
   * Invite/Add a registered user to the organization (OWNER only)
   */
  async inviteMember(orgId, { email, role = ORGANIZATION_ROLES.WRITER }, user) {
    if (!email || !email.trim()) {
      const err = new Error("Contributor email address is required.");
      err.statusCode = 400;
      throw err;
    }

    const assignedRole = role ? role.toUpperCase() : ORGANIZATION_ROLES.WRITER;
    if (!isValidOrgRole(assignedRole)) {
      const err = new Error(`Invalid organization role '${role}'.`);
      err.statusCode = 400;
      throw err;
    }

    const targetUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (!targetUser) {
      const err = new Error(
        "No registered contributor found with this email. Users must have an 8bloggen account before joining an organization."
      );
      err.statusCode = 404;
      throw err;
    }

    let membership = await OrganizationMembership.findOne({
      organizationId: orgId,
      userId: targetUser._id
    });

    const now = new Date();
    const actorId = user.id || user._id;

    if (membership) {
      if (membership.status === MEMBERSHIP_STATUSES.ACTIVE) {
        const err = new Error("This contributor is already an active member of this organization.");
        err.statusCode = 400;
        throw err;
      }
      // Re-activate member
      membership.status = MEMBERSHIP_STATUSES.ACTIVE;
      membership.role = assignedRole;
      membership.invitedBy = actorId;
      membership.joinedAt = now;
      await membership.save();
    } else {
      membership = new OrganizationMembership({
        organizationId: orgId,
        userId: targetUser._id,
        role: assignedRole,
        status: MEMBERSHIP_STATUSES.ACTIVE,
        invitedBy: actorId,
        joinedAt: now
      });
      await membership.save();
    }

    await OrganizationEvent.create({
      organizationId: orgId,
      actorUserId: actorId,
      action: ORGANIZATION_EVENT_ACTIONS.MEMBER_JOINED,
      targetUserId: targetUser._id,
      newState: { role: assignedRole, status: MEMBERSHIP_STATUSES.ACTIVE }
    });

    return {
      _id: membership._id,
      userId: targetUser._id,
      name: targetUser.name,
      email: targetUser.email,
      avatar: targetUser.avatar,
      bio: targetUser.bio,
      role: membership.role,
      status: membership.status,
      joinedAt: membership.joinedAt
    };
  }

  /**
   * Update member role with last-owner constraint enforcement (OWNER only)
   */
  async updateMemberRole(orgId, targetUserId, newRole, user) {
    const roleUpper = newRole ? newRole.toUpperCase() : "";
    if (!isValidOrgRole(roleUpper)) {
      const err = new Error(`Invalid role '${newRole}'.`);
      err.statusCode = 400;
      throw err;
    }

    const membership = await OrganizationMembership.findOne({
      organizationId: orgId,
      userId: targetUserId,
      status: MEMBERSHIP_STATUSES.ACTIVE
    });

    if (!membership) {
      const err = new Error("Active membership not found for this user in the organization.");
      err.statusCode = 404;
      throw err;
    }

    // Check last-owner demotion constraint
    if (membership.role === ORGANIZATION_ROLES.OWNER && roleUpper !== ORGANIZATION_ROLES.OWNER) {
      const activeOwnerCount = await OrganizationMembership.countDocuments({
        organizationId: orgId,
        role: ORGANIZATION_ROLES.OWNER,
        status: MEMBERSHIP_STATUSES.ACTIVE
      });

      if (activeOwnerCount <= 1) {
        const err = new Error(
          "Cannot demote the last Owner. An organization must have at least one active Owner. Transfer ownership or add another Owner first."
        );
        err.statusCode = 400;
        throw err;
      }
    }

    const previousRole = membership.role;
    membership.role = roleUpper;
    await membership.save();

    await OrganizationEvent.create({
      organizationId: orgId,
      actorUserId: user.id || user._id,
      action: ORGANIZATION_EVENT_ACTIONS.ROLE_CHANGED,
      targetUserId,
      previousState: { role: previousRole },
      newState: { role: roleUpper }
    });

    return membership;
  }

  /**
   * Remove member from organization with last-owner constraint (OWNER or self)
   */
  async removeMember(orgId, targetUserId, user) {
    const actorId = (user.id || user._id).toString();
    const isSelf = targetUserId.toString() === actorId;

    const membership = await OrganizationMembership.findOne({
      organizationId: orgId,
      userId: targetUserId,
      status: MEMBERSHIP_STATUSES.ACTIVE
    });

    if (!membership) {
      const err = new Error("Active membership not found.");
      err.statusCode = 404;
      throw err;
    }

    // Check last-owner removal constraint
    if (membership.role === ORGANIZATION_ROLES.OWNER) {
      const activeOwnerCount = await OrganizationMembership.countDocuments({
        organizationId: orgId,
        role: ORGANIZATION_ROLES.OWNER,
        status: MEMBERSHIP_STATUSES.ACTIVE
      });

      if (activeOwnerCount <= 1) {
        const err = new Error(
          "Cannot remove the last Owner of an organization. Transfer ownership before leaving or removing."
        );
        err.statusCode = 400;
        throw err;
      }
    }

    membership.status = MEMBERSHIP_STATUSES.REMOVED;
    await membership.save();

    await OrganizationEvent.create({
      organizationId: orgId,
      actorUserId: actorId,
      action: ORGANIZATION_EVENT_ACTIONS.MEMBER_REMOVED,
      targetUserId,
      reason: isSelf ? "Member left the organization voluntarily" : "Removed by organization owner"
    });

    return { message: "Member removed successfully." };
  }

  // --- Platform Admin Review & Operations ---

  async listAdminOrganizations(query = {}) {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(query.pageSize, 10) || 20));
    const skip = (page - 1) * pageSize;

    const filter = {};
    if (query.verificationStatus) {
      filter.verificationStatus = query.verificationStatus.toUpperCase();
    }
    if (query.status) {
      filter.status = query.status.toUpperCase();
    }

    const [organizations, total] = await Promise.all([
      Organization.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .populate("createdBy", "_id name email")
        .populate("verifiedBy", "_id name email"),
      Organization.countDocuments(filter)
    ]);

    return {
      organizations,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize) || 1
      }
    };
  }

  async adminVerify(orgId, adminUser) {
    const org = await Organization.findById(orgId);
    if (!org) {
      const err = new Error("Organization not found.");
      err.statusCode = 404;
      throw err;
    }

    const adminId = adminUser.id || adminUser._id;
    org.verificationStatus = ORGANIZATION_VERIFICATION_STATUSES.VERIFIED;
    org.verifiedAt = new Date();
    org.verifiedBy = adminId;
    org.verificationNotes = "";
    await org.save();

    await OrganizationEvent.create({
      organizationId: org._id,
      actorUserId: adminId,
      action: ORGANIZATION_EVENT_ACTIONS.VERIFIED,
      newState: { verificationStatus: org.verificationStatus, verifiedAt: org.verifiedAt }
    });

    return org;
  }

  async adminRejectVerification(orgId, reason, adminUser) {
    const org = await Organization.findById(orgId);
    if (!org) {
      const err = new Error("Organization not found.");
      err.statusCode = 404;
      throw err;
    }

    const adminId = adminUser.id || adminUser._id;
    org.verificationStatus = ORGANIZATION_VERIFICATION_STATUSES.REJECTED;
    org.verificationNotes = reason || "Verification criteria not met";
    await org.save();

    await OrganizationEvent.create({
      organizationId: org._id,
      actorUserId: adminId,
      action: ORGANIZATION_EVENT_ACTIONS.VERIFICATION_REJECTED,
      reason: org.verificationNotes
    });

    return org;
  }

  async adminSuspend(orgId, reason, adminUser) {
    const org = await Organization.findById(orgId);
    if (!org) {
      const err = new Error("Organization not found.");
      err.statusCode = 404;
      throw err;
    }

    const adminId = adminUser.id || adminUser._id;
    org.status = ORGANIZATION_STATUSES.SUSPENDED;
    await org.save();

    await OrganizationEvent.create({
      organizationId: org._id,
      actorUserId: adminId,
      action: ORGANIZATION_EVENT_ACTIONS.SUSPENDED,
      reason: reason || "Administrative suspension"
    });

    return org;
  }

  async adminRestore(orgId, adminUser) {
    const org = await Organization.findById(orgId);
    if (!org) {
      const err = new Error("Organization not found.");
      err.statusCode = 404;
      throw err;
    }

    const adminId = adminUser.id || adminUser._id;
    org.status = ORGANIZATION_STATUSES.ACTIVE;
    await org.save();

    await OrganizationEvent.create({
      organizationId: org._id,
      actorUserId: adminId,
      action: ORGANIZATION_EVENT_ACTIONS.RESTORED
    });

    return org;
  }
}

module.exports = new OrganizationService();
