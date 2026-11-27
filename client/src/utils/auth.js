// client/src/utils/auth.js

/**
 * Shared client authorization helpers.
 */

export function isPlatformAdmin(user) {
  if (!user) return false;
  return user.isAdmin === true || user.role === "admin";
}

export function isModeratorOrAdmin(user) {
  if (!user) return false;
  return user.role === "moderator" || isPlatformAdmin(user);
}
