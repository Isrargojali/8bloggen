// server/config/contactLimits.js

/**
 * Tunable constants for Contact Form Rate Limiting and Anti-Spam Defenses.
 * Centralized in one place for trivial tuning in production.
 */
module.exports = {
  // Rolling sliding-window duration (60 minutes in milliseconds)
  WINDOW_MS: 60 * 60 * 1000,

  // Maximum accepted submissions per client IP within the rolling window
  MAX_SUBMISSIONS: 5,

  // Retention threshold for opportunistic cleanup of submission log records (24 hours)
  CLEANUP_THRESHOLD_MS: 24 * 60 * 60 * 1000,

  // Editorial fallback error message when rate limit (HTTP 429) is triggered
  RATE_LIMIT_ERROR_MESSAGE:
    "You have sent several messages recently. Please wait a little while before submitting another enquiry, or return to the reference catalogue."
};

