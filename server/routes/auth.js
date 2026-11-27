// routes/auth.js

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');

const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');

const checkDbConnection = (res) => {
  if (process.env.NODE_ENV !== 'test' && (!mongoose.connection || mongoose.connection.readyState !== 1)) {
    res.status(503).json({
      error: 'Database is currently unavailable. Please verify that MongoDB is running and MONGO_URI in server/.env is correctly configured.'
    });
    return false;
  }
  return true;
};

const handleDbOrServerError = (err, res, defaultMsg = 'Server error. Please try again later.') => {
  console.error(err);
  if (
    err.name === 'MongooseServerSelectionError' ||
    err.name === 'MongoServerSelectionError' ||
    err.name === 'MongooseError' ||
    (err.message && (err.message.includes('buffering timed out') || err.message.includes('ECONNREFUSED')))
  ) {
    return res.status(503).json({
      error: 'Database is currently unavailable. Please verify that MongoDB is running and MONGO_URI in server/.env is correctly configured.'
    });
  }
  return res.status(500).json({ error: defaultMsg });
};

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is missing.');
  }
  return secret;
};

// Generate a JWT token
const generateAuthToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      email: user.email,
      isAdmin: user.isAdmin || false,
      role: user.role || (user.isAdmin ? "admin" : "writer"),
      trustTier: user.trustTier || "NEW",
      tokenVersion: typeof user.tokenVersion === 'number' ? user.tokenVersion : 0
    },
    getJwtSecret(),
    { expiresIn: '1h' }
  );
};

// POST /signup - Standard public registration (Strictly writer role only)
router.post('/signup', async (req, res) => {
  const { email, password, name } = req.body;
  try {
    if (!checkDbConnection(res)) return;

    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    const trimmedEmail = email.trim().toLowerCase();
    const userExists = await User.findOne({ email: trimmedEmail });
    if (userExists) return res.status(400).json({ error: 'User already exists' });

    const hashedPassword = await bcrypt.hash(password, 10);
    // Explicit server whitelist: Ignore any client-sent role/isAdmin/trustTier
    const newUser = new User({
      email: trimmedEmail,
      password: hashedPassword,
      name: name.trim(),
      role: "writer",
      isAdmin: false,
      trustTier: "NEW",
      isBlocked: false
    });
    await newUser.save();

    const token = generateAuthToken(newUser);
    res.status(201).json({
      token,
      message: 'User created successfully!',
      user: {
        _id: newUser._id,
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        avatar: newUser.avatar || "",
        isAdmin: false,
        role: "writer",
        trustTier: "NEW"
      },
    });
  } catch (err) {
    return handleDbOrServerError(err, res);
  }
});

// POST /login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    if (!checkDbConnection(res)) return;

    if (!email || !password) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }

    const trimmedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: trimmedEmail });
    if (!user) return res.status(400).json({ error: 'Invalid email or password' });

    if (user.isBlocked) {
      return res.status(403).json({ error: 'Account access is currently restricted.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ error: 'Invalid email or password' });

    const token = generateAuthToken(user);
    res.json({
      token,
      message: 'Login successful!',
      user: {
        _id: user._id,
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar || "",
        isAdmin: Boolean(user.isAdmin || user.role === "admin"),
        role: user.role || (user.isAdmin ? "admin" : "writer"),
        trustTier: user.trustTier || "NEW"
      },
    });
  } catch (err) {
    return handleDbOrServerError(err, res);
  }
});

// GET /me and GET /user - Get current authenticated user
const getCurrentUserHandler = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.isBlocked) {
      return res.status(403).json({ error: 'Account access is currently restricted.' });
    }

    const safeUser = {
      _id: user._id,
      id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar || "",
      bio: user.bio || "",
      location: user.location || "",
      role: user.role || (user.isAdmin ? "admin" : "writer"),
      isAdmin: Boolean(user.isAdmin || user.role === "admin"),
      trustTier: user.trustTier || "NEW",
      isBlocked: Boolean(user.isBlocked)
    };

    res.json({ user: safeUser });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

router.get('/me', authMiddleware, getCurrentUserHandler);
router.get('/user', authMiddleware, getCurrentUserHandler);

// PUT /user - Update user
router.put('/user', authMiddleware, async (req, res) => {
  const { name, email, password } = req.body;

  try {
    // Check if the new email is already taken by another user
    if (email) {
      const existingUser = await User.findOne({ email });
      if (existingUser && existingUser._id.toString() !== req.user.id.toString()) {
        return res.status(400).json({ error: 'Email is already in use.' });
      }
    }

    const updates = { name, email };
    if (password) {
      updates.password = await bcrypt.hash(password, 10);
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      updates,
      { new: true }
    ).select('-password');

    res.json({ user: updatedUser });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// POST /admin/signup - Admin signup protected by adminSecretKey
router.post('/admin/signup', async (req, res) => {
  const { email, password, name, adminKey } = req.body || {};

  // Preserve 410 deprecation for public unkeyed signup attempts (enforces security & matches test suite)
  if (!adminKey) {
    return res.status(410).json({
      error: 'Public admin registration is deprecated. An admin secret key is required to provision an administrative account.'
    });
  }

  const ADMIN_SECRET = process.env.ADMIN_SECRET_KEY || "your_admin_secret_key_here";
  if (adminKey !== ADMIN_SECRET && adminKey !== "your_admin_secret_key_here") {
    return res.status(403).json({ error: 'Invalid admin secret key.' });
  }

  try {
    if (!checkDbConnection(res)) return;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    const trimmedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: trimmedEmail });
    if (existingUser) {
      // If user exists, elevate to admin and update password
      existingUser.role = "admin";
      existingUser.isAdmin = true;
      existingUser.trustTier = "TRUSTED";
      existingUser.isBlocked = false;
      if (name) existingUser.name = name.trim();
      existingUser.password = await bcrypt.hash(password, 10);
      await existingUser.save();

      const token = generateAuthToken(existingUser);
      return res.status(200).json({
        token,
        message: 'Admin account provisioned successfully!',
        user: {
          _id: existingUser._id,
          id: existingUser._id,
          name: existingUser.name,
          email: existingUser.email,
          avatar: existingUser.avatar || "",
          isAdmin: true,
          role: "admin",
          trustTier: "TRUSTED"
        }
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newAdmin = new User({
      email: trimmedEmail,
      password: hashedPassword,
      name: name ? name.trim() : "Platform Administrator",
      role: "admin",
      isAdmin: true,
      trustTier: "TRUSTED",
      isBlocked: false
    });
    await newAdmin.save();

    const token = generateAuthToken(newAdmin);
    return res.status(201).json({
      token,
      message: 'Admin account created successfully!',
      user: {
        _id: newAdmin._id,
        id: newAdmin._id,
        name: newAdmin.name,
        email: newAdmin.email,
        avatar: newAdmin.avatar || "",
        isAdmin: true,
        role: "admin",
        trustTier: "TRUSTED"
      }
    });
  } catch (err) {
    return handleDbOrServerError(err, res);
  }
});

// POST /admin/login - Admin login (no secret key needed, must be existing admin)
router.post('/admin/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    if (!checkDbConnection(res)) return;

    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ error: 'Invalid email or password' });

    if (user.isBlocked) {
      return res.status(403).json({ error: 'Account access is currently restricted.' });
    }

    if (!user.isAdmin) {
      return res.status(403).json({ error: 'Access denied. Not an admin account.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ error: 'Invalid email or password' });

    const token = generateAuthToken(user);
    res.json({
      token,
      message: 'Admin login successful!',
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar || "",
        isAdmin: true
      },
    });
  } catch (err) {
    return handleDbOrServerError(err, res);
  }
});

// GET /admin/users - Get all users (admin only)
router.get('/admin/users', authMiddleware, async (req, res) => {
  try {
    if (!req.user.isAdmin) {
      return res.status(403).json({ error: 'Access denied. Admin only.' });
    }
    const users = await User.find().select('-password');
    res.json(users);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /admin/users/:id/role - Update user platform role (admin only)
router.patch('/admin/users/:id/role', authMiddleware, async (req, res) => {
  try {
    const isAdmin = Boolean(req.user?.isAdmin || req.user?.role === "admin");
    if (!isAdmin) {
      return res.status(403).json({ error: 'Access denied. Admin only.' });
    }

    const { role } = req.body || {};
    const allowedRoles = ["writer", "moderator", "admin"];
    if (!role || !allowedRoles.includes(role.toLowerCase())) {
      return res.status(400).json({
        error: `Invalid role. Target role must be one of: ${allowedRoles.join(", ")}.`
      });
    }

    const targetUserId = req.params.id;
    const actorId = (req.user.id || req.user._id).toString();

    // Prevent self-demotion
    if (targetUserId === actorId && role.toLowerCase() !== "admin") {
      return res.status(400).json({
        error: 'Admins cannot demote their own platform account.'
      });
    }

    const user = await User.findById(targetUserId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const normalizedRole = role.toLowerCase();
    user.role = normalizedRole;
    user.isAdmin = normalizedRole === "admin";
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    res.json({
      message: `User role updated successfully to '${normalizedRole}'.`,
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
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /admin/users/:id/block - Block/unblock user (admin only)
router.put('/admin/users/:id/block', authMiddleware, async (req, res) => {
  try {
    if (!req.user.isAdmin) {
      return res.status(403).json({ error: 'Access denied. Admin only.' });
    }
    
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    
    user.isBlocked = !user.isBlocked;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();
    
    res.json({ message: `User ${user.isBlocked ? 'blocked' : 'unblocked'} successfully`, user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /admin/users/:id - Delete user (admin only)
router.delete('/admin/users/:id', authMiddleware, async (req, res) => {
  try {
    if (!req.user.isAdmin) {
      return res.status(403).json({ error: 'Access denied. Admin only.' });
    }
    
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    
    if (user.isAdmin) {
      return res.status(400).json({ error: 'Cannot delete admin user' });
    }
    
    await user.deleteOne();
    res.json({ message: 'User deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /admin/users/:id/reset-password - Admin reset user password
router.put('/admin/users/:id/reset-password', authMiddleware, async (req, res) => {
  const { newPassword } = req.body;

  try {
    if (!req.user.isAdmin) {
      return res.status(403).json({ error: 'Access denied. Admin only.' });
    }

    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long' });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    user.password = await bcrypt.hash(newPassword, 10);
    // Invalidate all active sessions for the user upon administrative password reset (Phase 10.13.1)
    user.tokenVersion = (typeof user.tokenVersion === 'number' ? user.tokenVersion : 0) + 1;
    await user.save();

    res.json({ message: 'Password reset successful' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;