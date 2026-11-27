// server/domain/verificationStates.js

const VERIFICATION_STATES = Object.freeze({
  UNVERIFIED: "unverified",
  LEGACY_UNVERIFIED: "legacy_unverified",
  NEEDS_CHECK: "needs_check",
  VERIFIED: "verified",
  DISPUTED: "disputed",
  FAILED: "failed",
  FLAGGED: "flagged",
  PENDING_REVIEW: "pending_review"
});

// All accepted values in the database, with case-insensitive and legacy support
const ALL_VERIFICATION_STATES = Object.freeze([
  "unverified",
  "legacy_unverified",
  "needs_check",
  "verified",
  "disputed",
  "failed",
  "flagged",
  "pending_review",
  "UNVERIFIED",
  "LEGACY_UNVERIFIED",
  "NEEDS_CHECK",
  "VERIFIED",
  "DISPUTED",
  "FAILED",
  "FLAGGED",
  "PENDING_REVIEW"
]);

const isValidVerificationState = (state) => {
  if (!state || typeof state !== "string") return false;
  return ALL_VERIFICATION_STATES.includes(state) || ALL_VERIFICATION_STATES.includes(state.toLowerCase());
};

module.exports = {
  VERIFICATION_STATES,
  ALL_VERIFICATION_STATES,
  isValidVerificationState
};
