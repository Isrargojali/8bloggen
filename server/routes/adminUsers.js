// server/routes/adminUsers.js

const express = require("express");
const router = express.Router();
const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");
const { isPlatformAdmin } = require("../utils/authUtils");
const { parsePagination } = require("../utils/pagination");
const { escapeRegex } = require("../utils/escapeRegex");

// Admin authorization guard
const requireAdmin = (req, res, next) => {
  if (!isPlatformAdmin(req.user)) {
    return res.status(403).json({ error: "Access denied. Platform Admin role required." });
  }
  next();
};

router.use(authMiddleware);
router.use(requireAdmin);

/**
 * GET /api/admin/users
 * Search, filter, and list users with pagination (Admin only).
 * Strictly excludes password hashes and sensitive secrets.
 */
router.get("/", async (req, res) => {
  try {
    const { page, pageSize, skip } = parsePagination(req.query, { defaultPageSize: 20, maxPageSize: 100 });

    const filter = {};

    if (req.query.q) {
      const q = req.query.q.trim().slice(0, 100);
      const regex = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ name: regex }, { email: regex }];
    }

    if (req.query.role && ["writer", "moderator", "admin"].includes(req.query.role.toLowerCase())) {
      filter.role = req.query.role.toLowerCase();
    }

    if (req.query.status === "blocked") {
      filter.isBlocked = true;
    } else if (req.query.status === "active") {
      filter.isBlocked = { $ne: true };
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("_id name email role isAdmin trustTier isBlocked createdAt updatedAt")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
      User.countDocuments(filter)
    ]);

    const safeUsers = Array.isArray(users) ? users : [];
    const formatted = safeUsers.map((u) => ({
      _id: u._id,
      id: u._id,
      name: u.name,
      email: u.email,
      role: u.role || (u.isAdmin ? "admin" : "writer"),
      isAdmin: Boolean(u.isAdmin || u.role === "admin"),
      trustTier: u.trustTier || "NEW",
      isBlocked: Boolean(u.isBlocked),
      createdAt: u.createdAt,
      updatedAt: u.updatedAt
    }));

    res.json({
      users: formatted,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize) || 1
      }
    });
  } catch (err) {
    console.error("Admin user list error:", err);
    res.status(500).json({ error: "Failed to load user management records." });
  }
});

/**
 * PATCH /api/admin/users/:id/role
 * Assign platform role (writer, moderator, admin) (Admin only).
 * Prevents self-demotion lockout.
 */
router.patch("/:id/role", async (req, res) => {
  try {
    const { role } = req.body || {};
    const targetUserId = req.params.id;
    const actorId = (req.user.id || req.user._id).toString();

    const allowedRoles = ["writer", "moderator", "admin"];
    if (!role || !allowedRoles.includes(role.toLowerCase())) {
      return res.status(400).json({
        error: `Invalid role. Target role must be one of: ${allowedRoles.join(", ")}.`
      });
    }

    const normalizedRole = role.toLowerCase();

    // Prevent self-demotion to avoid lockout
    if (targetUserId === actorId && normalizedRole !== "admin") {
      return res.status(400).json({
        error: "Admins cannot demote their own platform account to prevent lockout."
      });
    }

    const user = await User.findById(targetUserId);
    if (!user) {
      return res.status(404).json({ error: "User account not found." });
    }

    const previousRole = user.role || (user.isAdmin ? "admin" : "writer");
    user.role = normalizedRole;
    user.isAdmin = normalizedRole === "admin";
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    res.json({
      success: true,
      message: `User role successfully changed from '${previousRole}' to '${normalizedRole}'.`,
      user: {
        _id: user._id,
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isAdmin: user.isAdmin,
        trustTier: user.trustTier,
        isBlocked: user.isBlocked
      }
    });
  } catch (err) {
    console.error("Admin role update error:", err);
    res.status(500).json({ error: "Failed to update user role." });
  }
});

/**
 * PATCH /api/admin/users/:id/block
 * Block or unblock a user account (Admin only).
 * Prevents self-blocking.
 */
router.patch("/:id/block", async (req, res) => {
  try {
    const targetUserId = req.params.id;
    const actorId = (req.user.id || req.user._id).toString();

    if (targetUserId === actorId) {
      return res.status(400).json({ error: "Admins cannot block their own account." });
    }

    const user = await User.findById(targetUserId);
    if (!user) {
      return res.status(404).json({ error: "User account not found." });
    }

    let newBlockedState;
    if (typeof req.body?.isBlocked === "boolean") {
      newBlockedState = req.body.isBlocked;
    } else {
      newBlockedState = !user.isBlocked;
    }

    user.isBlocked = newBlockedState;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    res.json({
      success: true,
      message: `User account ${user.isBlocked ? "blocked" : "unblocked"} successfully.`,
      user: {
        _id: user._id,
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isAdmin: user.isAdmin,
        isBlocked: user.isBlocked
      }
    });
  } catch (err) {
    console.error("Admin user block error:", err);
    res.status(500).json({ error: "Failed to update account block state." });
  }
});

module.exports = router;
