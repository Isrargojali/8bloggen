// server/modules/media/media.service.js

const crypto = require("crypto");
const mongoose = require("mongoose");
const MediaAsset = require("../../models/MediaAsset");
const Organization = require("../../models/Organization");
const OrganizationMembership = require("../../models/OrganizationMembership");
const Article = require("../../models/Article");
const ArticleRevision = require("../../models/ArticleRevision");
const { getStorageProvider } = require("./storage");
const { validateMediaBuffer } = require("./media.validator");
const { processImageVariants } = require("./media.processor");
const { MEDIA_USAGE_TYPES } = require("../../domain/mediaUsageTypes");
const { MEDIA_STATUS } = require("../../domain/mediaStatus");
const { ORGANIZATION_ROLES } = require("../../domain/organizationRoles");

/**
 * Format a MediaAsset document into a public/client-safe projection (Part 18, 35)
 */
function toSafeMediaProjection(asset) {
  if (!asset) return null;

  return {
    _id: asset._id,
    id: asset._id,
    storageKey: asset.storageKey,
    publicUrl: asset.publicUrl,
    originalFilename: asset.originalFilename,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    sha256: asset.sha256,
    width: asset.width,
    height: asset.height,
    altText: asset.altText || "",
    caption: asset.caption || "",
    credit: asset.credit || "",
    isDecorative: Boolean(asset.isDecorative),
    rights: {
      licenseType: asset.rights?.licenseType || "UNKNOWN",
      licenseUrl: asset.rights?.licenseUrl || "",
      copyrightHolder: asset.rights?.copyrightHolder || "",
      sourceUrl: asset.rights?.sourceUrl || ""
    },
    usageType: asset.usageType,
    status: asset.status,
    uploadedBy: asset.uploadedBy?._id || asset.uploadedBy,
    organizationId: asset.organizationId?._id || asset.organizationId || null,
    variants: asset.variants ? {
      original: asset.variants.original ? {
        url: asset.variants.original.url,
        width: asset.variants.original.width,
        height: asset.variants.original.height,
        sizeBytes: asset.variants.original.sizeBytes,
        mimeType: asset.variants.original.mimeType || "image/webp"
      } : null,
      large: asset.variants.large ? {
        url: asset.variants.large.url,
        width: asset.variants.large.width,
        height: asset.variants.large.height,
        sizeBytes: asset.variants.large.sizeBytes,
        mimeType: asset.variants.large.mimeType || "image/webp"
      } : null,
      medium: asset.variants.medium ? {
        url: asset.variants.medium.url,
        width: asset.variants.medium.width,
        height: asset.variants.medium.height,
        sizeBytes: asset.variants.medium.sizeBytes,
        mimeType: asset.variants.medium.mimeType || "image/webp"
      } : null,
      thumbnail: asset.variants.thumbnail ? {
        url: asset.variants.thumbnail.url,
        width: asset.variants.thumbnail.width,
        height: asset.variants.thumbnail.height,
        sizeBytes: asset.variants.thumbnail.sizeBytes,
        mimeType: asset.variants.thumbnail.mimeType || "image/webp"
      } : null,
      og: asset.variants.og ? {
        url: asset.variants.og.url,
        width: asset.variants.og.width,
        height: asset.variants.og.height,
        sizeBytes: asset.variants.og.sizeBytes,
        mimeType: asset.variants.og.mimeType || "image/webp"
      } : null
    } : null,
    createdAt: asset.createdAt,
    updatedAt: asset.updatedAt
  };
}

class MediaService {
  constructor(storageProvider = null) {
    this.storage = storageProvider || getStorageProvider();
  }

  /**
   * Upload and process a new media asset.
   */
  async uploadMedia({
    file,
    userId,
    organizationId = null,
    usageType = MEDIA_USAGE_TYPES.ARTICLE_IMAGE,
    altText = "",
    caption = "",
    credit = "",
    rights = {},
    isDecorative = false
  }) {
    if (!file || !file.buffer) {
      const err = new Error("No file uploaded.");
      err.statusCode = 400;
      throw err;
    }

    if (!userId) {
      const err = new Error("Authentication required for media upload.");
      err.statusCode = 401;
      throw err;
    }

    // 1. Organization Authorization Checks (Part 5 & 40)
    let verifiedOrgId = null;
    if (organizationId) {
      const org = await Organization.findById(organizationId);
      if (!org) {
        const err = new Error("Target organization not found.");
        err.statusCode = 404;
        throw err;
      }

      if (org.status !== "ACTIVE") {
        const err = new Error("Cannot upload media for a suspended organization.");
        err.statusCode = 403;
        throw err;
      }

      const membership = await OrganizationMembership.findOne({
        organizationId: org._id,
        userId,
        status: "ACTIVE"
      });

      if (!membership) {
        const err = new Error("You are not an active member of this organization.");
        err.statusCode = 403;
        throw err;
      }

      // If uploading an ORGANIZATION_LOGO, must be OWNER (Part 27, 40)
      if (usageType === MEDIA_USAGE_TYPES.ORGANIZATION_LOGO && membership.role !== ORGANIZATION_ROLES.OWNER) {
        const err = new Error("Only organization Owners can upload an organization logo.");
        err.statusCode = 403;
        throw err;
      }

      verifiedOrgId = org._id;
    }

    // 2. Validate Buffer, Magic Bytes, Dimensions, and Size (Part 6, 7, 8, 9)
    const validation = await validateMediaBuffer({
      buffer: file.buffer,
      claimedMimeType: file.mimetype,
      originalFilename: file.originalname
    });

    // 2.5 Storage Quota Enforcement (Phase 8 Part 10 & 25)
    const quotaService = require("../quota/quota.service");
    const incomingBytes = validation.sizeBytes || file.buffer.length;
    const quotaCheck = await quotaService.canUploadMedia({
      userId,
      organizationId: verifiedOrgId,
      incomingSizeBytes: incomingBytes
    });

    if (!quotaCheck.allowed) {
      const err = new Error(quotaCheck.message || "Your current plan does not have enough storage capacity for this upload.");
      err.statusCode = 403;
      err.code = quotaCheck.code || "PLAN_STORAGE_LIMIT_REACHED";
      err.limit = quotaCheck.limit;
      err.used = quotaCheck.used;
      throw err;
    }

    // 3. Compute SHA256 Checksum for Deduplication & Integrity (Part 45)
    const sha256 = crypto.createHash("sha256").update(file.buffer).digest("hex");

    // 4. Generate Safe Storage Keys (Part 10)
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, "0");
    const uuid = crypto.randomUUID();
    const contextPrefix = verifiedOrgId
      ? `media/organizations/${verifiedOrgId}`
      : `media/articles/${userId}`;
    const baseKey = `${contextPrefix}/${year}/${month}/${uuid}`;

    // 5. Generate Responsive Variants via Sharp (Part 11, 12)
    const variantsData = await processImageVariants(file.buffer, {
      width: validation.width,
      height: validation.height
    });

    // 6. Upload Variants via Storage Provider (Part 2)
    const uploadedVariants = {};

    // Upload original WebP
    const origKey = `${baseKey}.webp`;
    const origUpload = await this.storage.upload({
      key: origKey,
      buffer: variantsData.original.buffer,
      mimeType: "image/webp"
    });

    uploadedVariants.original = {
      key: origKey,
      url: origUpload.url,
      width: variantsData.original.width,
      height: variantsData.original.height,
      sizeBytes: variantsData.original.sizeBytes,
      mimeType: "image/webp"
    };

    // Upload remaining variants
    for (const [varName, varObj] of Object.entries(variantsData)) {
      if (varName === "original") continue;

      const varKey = `${baseKey}_${varName}.webp`;
      const vUpload = await this.storage.upload({
        key: varKey,
        buffer: varObj.buffer,
        mimeType: "image/webp"
      });

      uploadedVariants[varName] = {
        key: varKey,
        url: vUpload.url,
        width: varObj.width,
        height: varObj.height,
        sizeBytes: varObj.sizeBytes,
        mimeType: "image/webp"
      };
    }

    // 7. Persist MediaAsset in MongoDB (Part 3)
    const mediaAsset = new MediaAsset({
      storageProvider: process.env.MEDIA_STORAGE_PROVIDER || (process.env.NODE_ENV === "test" ? "memory" : "local"),
      storageKey: origKey,
      publicUrl: origUpload.url,
      originalFilename: file.originalname || "image.webp",
      mimeType: validation.mimeType || "image/webp",
      sizeBytes: variantsData.original.sizeBytes,
      width: variantsData.original.width,
      height: variantsData.original.height,
      sha256,
      altText: altText ? altText.trim() : "",
      caption: caption ? caption.trim() : "",
      credit: credit ? credit.trim() : "",
      isDecorative: Boolean(isDecorative),
      rights: {
        licenseType: rights?.licenseType || "UNKNOWN",
        licenseUrl: rights?.licenseUrl || "",
        copyrightHolder: rights?.copyrightHolder || "",
        sourceUrl: rights?.sourceUrl || ""
      },
      uploadedBy: userId,
      organizationId: verifiedOrgId,
      usageType: usageType || MEDIA_USAGE_TYPES.ARTICLE_IMAGE,
      status: MEDIA_STATUS.ACTIVE,
      variants: uploadedVariants
    });

    await mediaAsset.save();

    return toSafeMediaProjection(mediaAsset);
  }

  /**
   * Retrieve a single media asset by ID
   */
  async getMediaById(id) {
    if (!id) {
      const err = new Error("Invalid media ID.");
      err.statusCode = 400;
      throw err;
    }

    const asset = await MediaAsset.findById(id);
    if (!asset || asset.status === MEDIA_STATUS.DELETED) {
      const err = new Error("Media asset not found.");
      err.statusCode = 404;
      throw err;
    }

    return toSafeMediaProjection(asset);
  }

  /**
   * List media assets for a user or organization with pagination
   */
  async listMedia({ user, organizationId = null, usageType = null, page = 1, pageSize = 20 }) {
    if (!user) {
      const err = new Error("Authentication required.");
      err.statusCode = 401;
      throw err;
    }

    const currentUserId = user.id || user._id;
    const query = { status: MEDIA_STATUS.ACTIVE };

    if (organizationId) {
      // Validate membership in organization
      const membership = await OrganizationMembership.findOne({
        organizationId,
        userId: currentUserId,
        status: "ACTIVE"
      });

      if (!membership) {
        const err = new Error("Access denied: You are not a member of this organization.");
        err.statusCode = 403;
        throw err;
      }

      query.organizationId = organizationId;
    } else {
      // Personal media
      query.uploadedBy = currentUserId;
      query.organizationId = null;
    }

    if (usageType) {
      query.usageType = usageType;
    }

    const skip = (Math.max(1, page) - 1) * pageSize;
    const [assets, total] = await Promise.all([
      MediaAsset.find(query).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
      MediaAsset.countDocuments(query)
    ]);

    const safeAssets = (assets || []).map(toSafeMediaProjection);

    return {
      media: safeAssets,
      assets: safeAssets,
      pagination: {
        page: Number(page),
        pageSize: Number(pageSize),
        total,
        totalPages: Math.ceil(total / pageSize) || 1
      }
    };
  }

  /**
   * Update metadata (altText, caption, credit, rights, isDecorative)
   */
  async updateMediaMetadata(id, updates, user) {
    if (!user) {
      const err = new Error("Authentication required.");
      err.statusCode = 401;
      throw err;
    }

    const asset = await MediaAsset.findById(id);
    if (!asset || asset.status === MEDIA_STATUS.DELETED) {
      const err = new Error("Media asset not found.");
      err.statusCode = 404;
      throw err;
    }

    const currentUserId = (user.id || user._id || "").toString();
    const assetOwnerId = asset.uploadedBy ? (asset.uploadedBy._id || asset.uploadedBy).toString() : "";

    // Authorization: User must own the asset, or have EDITOR/OWNER in the organization (Part 40)
    if (asset.organizationId) {
      const membership = await OrganizationMembership.findOne({
        organizationId: asset.organizationId,
        userId: currentUserId,
        status: "ACTIVE"
      });

      if (!membership) {
        const err = new Error("Access denied.");
        err.statusCode = 403;
        throw err;
      }

      // WRITER can only update their own uploads
      if (
        membership.role === ORGANIZATION_ROLES.WRITER &&
        assetOwnerId !== currentUserId
      ) {
        const err = new Error("Organization Writers can only update media they uploaded.");
        err.statusCode = 403;
        throw err;
      }
    } else {
      // Personal asset
      if (assetOwnerId !== currentUserId && user.role !== "admin") {
        const err = new Error("Access denied: You do not own this media asset.");
        err.statusCode = 403;
        throw err;
      }
    }

    // Apply metadata updates
    if (typeof updates.altText === "string") {
      asset.altText = updates.altText.trim();
    }
    if (typeof updates.caption === "string") {
      asset.caption = updates.caption.trim();
    }
    if (typeof updates.credit === "string") {
      asset.credit = updates.credit.trim();
    }
    if (typeof updates.isDecorative === "boolean") {
      asset.isDecorative = updates.isDecorative;
    }
    if (updates.rights && typeof updates.rights === "object") {
      if (updates.rights.licenseType) asset.rights.licenseType = updates.rights.licenseType;
      if (typeof updates.rights.licenseUrl === "string") asset.rights.licenseUrl = updates.rights.licenseUrl.trim();
      if (typeof updates.rights.copyrightHolder === "string") asset.rights.copyrightHolder = updates.rights.copyrightHolder.trim();
      if (typeof updates.rights.sourceUrl === "string") asset.rights.sourceUrl = updates.rights.sourceUrl.trim();
    }

    await asset.save();
    return toSafeMediaProjection(asset);
  }

  /**
   * Soft-delete media asset with publish and revision integrity protection (Part 30, 31, 32, 33)
   */
  async softDeleteMedia(id, user) {
    if (!user) {
      const err = new Error("Authentication required.");
      err.statusCode = 401;
      throw err;
    }

    const asset = await MediaAsset.findById(id);
    if (!asset || asset.status === MEDIA_STATUS.DELETED) {
      const err = new Error("Media asset not found.");
      err.statusCode = 404;
      throw err;
    }

    const currentUserId = (user.id || user._id || "").toString();
    const assetOwnerId = asset.uploadedBy ? (asset.uploadedBy._id || asset.uploadedBy).toString() : "";

    // Authorization
    if (asset.organizationId) {
      const membership = await OrganizationMembership.findOne({
        organizationId: asset.organizationId,
        userId: currentUserId,
        status: "ACTIVE"
      });

      if (!membership) {
        const err = new Error("Access denied.");
        err.statusCode = 403;
        throw err;
      }

      if (
        membership.role === ORGANIZATION_ROLES.WRITER &&
        assetOwnerId !== currentUserId
      ) {
        const err = new Error("Organization Writers can only delete their own media.");
        err.statusCode = 403;
        throw err;
      }
    } else {
      if (assetOwnerId !== currentUserId && user.role !== "admin") {
        const err = new Error("Access denied: You do not own this media asset.");
        err.statusCode = 403;
        throw err;
      }
    }

    // PUBLISHED ARTICLE REFERENCE INTEGRITY CHECK (Part 30 & 33)
    // Check if asset is used as cover image on any PUBLISHED article
    const isCoverInPublished = await Article.findOne({
      coverMediaId: asset._id.toString(),
      status: "PUBLISHED"
    });

    if (isCoverInPublished) {
      const err = new Error(
        "Cannot delete media asset: It is actively referenced by a published article."
      );
      err.statusCode = 400;
      throw err;
    }

    // Check if asset url or id is embedded in the contentHTML of any PUBLISHED article revision
    const publishedArticles = await Article.find({ status: "PUBLISHED" }).select("publishedRevisionId");
    const publishedRevIds = publishedArticles.map((a) => a.publishedRevisionId).filter(Boolean);

    if (publishedRevIds.length > 0) {
      const mediaIdStr = asset._id.toString();
      const mediaUrlStr = asset.publicUrl;

      const isEmbeddedInPublished = await ArticleRevision.findOne({
        _id: { $in: publishedRevIds },
        $or: [
          { contentHTML: { $regex: mediaIdStr } },
          { contentHTML: { $regex: mediaUrlStr } }
        ]
      });

      if (isEmbeddedInPublished) {
        const err = new Error(
          "Cannot delete media asset: It is actively referenced by a published article."
        );
        err.statusCode = 400;
        throw err;
      }
    }

    // Apply Soft Delete (Part 32)
    asset.status = MEDIA_STATUS.DELETED;
    asset.deletedAt = new Date();
    await asset.save();

    return {
      success: true,
      message: "Media asset deleted successfully."
    };
  }

  /**
   * Set organization logo (Part 27 & 40)
   */
  async setOrganizationLogo({ organizationId, mediaId, user }) {
    if (!user) {
      const err = new Error("Authentication required.");
      err.statusCode = 401;
      throw err;
    }

    const org = await Organization.findById(organizationId);
    if (!org) {
      const err = new Error("Organization not found.");
      err.statusCode = 404;
      throw err;
    }

    // Enforce OWNER only (Part 27, 40)
    const membership = await OrganizationMembership.findOne({
      organizationId: org._id,
      userId: user.id || user._id,
      status: "ACTIVE"
    });

    if (!membership || membership.role !== ORGANIZATION_ROLES.OWNER) {
      const err = new Error("Only organization Owners can change the organization logo.");
      err.statusCode = 403;
      throw err;
    }

    const mediaAsset = await MediaAsset.findById(mediaId);
    if (!mediaAsset || mediaAsset.status === MEDIA_STATUS.DELETED) {
      const err = new Error("Selected media asset not found.");
      err.statusCode = 404;
      throw err;
    }

    // Logo URL: use thumbnail or publicUrl
    const logoUrl = mediaAsset.variants?.thumbnail?.url || mediaAsset.publicUrl;

    org.logo = logoUrl;
    org.logoMediaId = mediaAsset._id;
    await org.save();

    mediaAsset.usageType = MEDIA_USAGE_TYPES.ORGANIZATION_LOGO;
    if (!mediaAsset.organizationId) {
      mediaAsset.organizationId = org._id;
    }
    if (typeof mediaAsset.save === "function") {
      await mediaAsset.save();
    }

    return {
      organization: org,
      organizationId: org._id,
      logo: org.logo,
      logoMediaId: org.logoMediaId
    };
  }

  /**
   * Reusable query for storage and count metrics (Part 41 & 42)
   */
  async getMediaUsageMetrics({ userId = null, organizationId = null }) {
    const match = { status: MEDIA_STATUS.ACTIVE };

    if (organizationId) {
      match.organizationId = new mongoose.Types.ObjectId(organizationId);
    } else if (userId) {
      match.uploadedBy = new mongoose.Types.ObjectId(userId);
      match.organizationId = null;
    }

    const results = await MediaAsset.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalBytes: { $sum: "$sizeBytes" },
          totalCount: { $sum: 1 }
        }
      }
    ]);

    if (!results || results.length === 0) {
      return { totalBytes: 0, totalCount: 0, totalMB: 0 };
    }

    const totalBytes = results[0].totalBytes || 0;
    const totalCount = results[0].totalCount || 0;
    const totalMB = Number((totalBytes / (1024 * 1024)).toFixed(2));

    return { totalBytes, totalCount, totalMB };
  }
}

const defaultInstance = new MediaService();
defaultInstance.MediaService = MediaService;

module.exports = defaultInstance;
