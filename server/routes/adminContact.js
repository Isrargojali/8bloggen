// server/routes/adminContact.js

const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const ContactMessage = require("../models/ContactMessage");
const authMiddleware = require("../middleware/authMiddleware");
const { isPlatformAdmin } = require("../utils/authUtils");
const { parsePagination } = require("../utils/pagination");

// Enforce Admin-only access for internal contact operations (Phase 10.13.2)
const requireAdmin = (req, res, next) => {
  if (!isPlatformAdmin(req.user)) {
    return res.status(403).json({ error: "Access denied. Platform Admin role required." });
  }
  next();
};

router.use(authMiddleware);
router.use(requireAdmin);

const VALID_STATUSES = ["UNREAD", "READ", "RESOLVED", "ARCHIVED"];

// Minimal controlled state transitions (Step 6)
const ALLOWED_TRANSITIONS = {
  UNREAD: ["READ", "RESOLVED", "ARCHIVED"],
  READ: ["RESOLVED", "ARCHIVED", "UNREAD"],
  RESOLVED: ["ARCHIVED", "READ"], // Reopen allowed (RESOLVED -> READ)
  ARCHIVED: ["READ", "RESOLVED"]
};

/**
 * GET /api/admin/contact
 * List contact inbox submissions with filtering, sorting, pagination, and data minimization.
 * Strictly excludes network metadata (ipAddress, userAgent).
 */
router.get("/", async (req, res) => {
  try {
    const { page, pageSize, skip } = parsePagination(req.query, {
      defaultPageSize: 20,
      maxPageSize: 100
    });

    const filter = {};

    // Filter by status if specified
    if (req.query.status && req.query.status.trim() && req.query.status.toLowerCase() !== "all") {
      const st = req.query.status.trim();
      filter.status = { $in: [st.toLowerCase(), st.toUpperCase()] };
    }

    // Filter by reason if specified
    if (req.query.reason && req.query.reason.trim() && req.query.reason.toLowerCase() !== "all") {
      filter.reason = req.query.reason.trim();
    }

    // Sort order (default: newest first)
    const sort = req.query.sort === "oldest" ? { createdAt: 1 } : { createdAt: -1 };

    // Execute paginated lean query with strict field projection
    const [messages, total] = await Promise.all([
      ContactMessage.find(filter)
        .select("_id name email reason status articleUrl message createdAt updatedAt")
        .sort(sort)
        .skip(skip)
        .limit(pageSize)
        .lean(),
      ContactMessage.countDocuments(filter)
    ]);

    const formatted = (messages || []).map((msg) => ({
      _id: msg._id,
      name: msg.name,
      email: msg.email,
      reason: msg.reason,
      status: (msg.status || "UNREAD").toUpperCase(),
      articleUrl: msg.articleUrl || "",
      messagePreview: msg.message
        ? msg.message.length > 150
          ? `${msg.message.slice(0, 150)}...`
          : msg.message
        : "",
      createdAt: msg.createdAt,
      updatedAt: msg.updatedAt
    }));

    return res.status(200).json({
      success: true,
      data: formatted,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize) || 1
      }
    });
  } catch (err) {
    console.error("Admin Contact List Error:", err.message);
    return res.status(500).json({ error: "Failed to retrieve contact messages." });
  }
});

/**
 * GET /api/admin/contact/:id
 * Retrieve single contact message detail.
 * Excludes technical metadata (ipAddress, userAgent) for privacy.
 */
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid contact message ID." });
    }

    const message = await ContactMessage.findById(id)
      .select("_id name email reason articleUrl message status createdAt updatedAt lastStatusChangedAt updatedBy")
      .populate("updatedBy", "name email")
      .lean();

    if (!message) {
      return res.status(404).json({ error: "Contact message not found." });
    }

    return res.status(200).json({
      success: true,
      data: {
        _id: message._id,
        name: message.name,
        email: message.email,
        reason: message.reason,
        articleUrl: message.articleUrl || "",
        message: message.message,
        status: (message.status || "UNREAD").toUpperCase(),
        createdAt: message.createdAt,
        updatedAt: message.updatedAt,
        lastStatusChangedAt: message.lastStatusChangedAt || null,
        updatedBy: message.updatedBy || null
      }
    });
  } catch (err) {
    console.error("Admin Contact Detail Error:", err.message);
    return res.status(500).json({ error: "Failed to retrieve contact message details." });
  }
});

/**
 * PATCH /api/admin/contact/:id/status
 * Perform controlled status transition on contact submission.
 */
router.patch("/:id/status", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid contact message ID." });
    }

    const { status } = req.body || {};
    if (!status || typeof status !== "string") {
      return res.status(400).json({ error: "A valid status is required." });
    }

    const targetStatus = status.trim().toUpperCase();
    if (!VALID_STATUSES.includes(targetStatus)) {
      return res.status(400).json({
        error: `Invalid status. Must be one of: ${VALID_STATUSES.join(", ")}`
      });
    }

    const existing = await ContactMessage.findById(id);
    if (!existing) {
      return res.status(404).json({ error: "Contact message not found." });
    }

    const currentStatus = (existing.status || "UNREAD").toUpperCase();

    // Idempotent: same status requires no transition
    if (currentStatus === targetStatus) {
      return res.status(200).json({
        success: true,
        data: {
          _id: existing._id,
          name: existing.name,
          email: existing.email,
          reason: existing.reason,
          status: targetStatus,
          createdAt: existing.createdAt,
          updatedAt: existing.updatedAt,
          lastStatusChangedAt: existing.lastStatusChangedAt || null
        }
      });
    }

    // Validate state transition
    const allowed = ALLOWED_TRANSITIONS[currentStatus] || [];
    if (!allowed.includes(targetStatus)) {
      return res.status(400).json({
        error: `Invalid status transition from ${currentStatus} to ${targetStatus}.`
      });
    }

    // Store canonical lowercase in MongoDB (Phase 10.14.1)
    existing.status = targetStatus.toLowerCase();
    existing.lastStatusChangedAt = new Date();
    if (req.user?._id) {
      existing.updatedBy = req.user._id;
    }
    await existing.save();

    return res.status(200).json({
      success: true,
      data: {
        _id: existing._id,
        name: existing.name,
        email: existing.email,
        reason: existing.reason,
        status: targetStatus,
        createdAt: existing.createdAt,
        updatedAt: existing.updatedAt,
        lastStatusChangedAt: existing.lastStatusChangedAt
      }
    });
  } catch (err) {
    console.error("Admin Contact Status Update Error:", err.message);
    return res.status(500).json({ error: "Failed to update contact message status." });
  }
});

module.exports = router;
