// server/utils/authUtils.js

/**
 * Authoritative platform role checks for server operations.
 */

/**
 * Checks if a user has platform administrator privileges.
 * 
 * @param {Object} user - The user object from req.user or DB
 * @returns {boolean}
 */
function isPlatformAdmin(user) {
  if (!user) return false;
  return user.isAdmin === true || user.role === "admin";
}

/**
 * Checks if a user has moderator or admin privileges.
 * 
 * @param {Object} user - The user object from req.user or DB
 * @returns {boolean}
 */
function isModeratorOrAdmin(user) {
  if (!user) return false;
  return user.role === "moderator" || isPlatformAdmin(user);
}

module.exports = {
  isPlatformAdmin,
  isModeratorOrAdmin
};
