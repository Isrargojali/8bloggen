// server/domain/trustTiers.js

/**
 * Contributor Trust Tier Model
 * 
 * Editorial trust is NOT a subscription or marketing tier.
 * It designates historical adherence to regional reference standards:
 * - NEW: Contributor undergoing editorial review and manual moderation.
 * - TRUSTED: Established contributor with a proven record of verified reference articles.
 */
const TRUST_TIERS = Object.freeze({
  NEW: "NEW",
  TRUSTED: "TRUSTED"
});

const ALL_TRUST_TIERS = Object.freeze(Object.values(TRUST_TIERS));

const DEFAULT_TRUST_TIER = TRUST_TIERS.NEW;

const isValidTrustTier = (tier) => ALL_TRUST_TIERS.includes(tier);

/**
 * Editorial Policy Configuration
 */
const TRUST_POLICY = Object.freeze({
  APPROVALS_REQUIRED_FOR_UPGRADE: 5, // Clean approvals before auto-promotion
  MAX_DAYS_RECENT_REJECTION_BLOCK: 30 // Recent rejection blocks auto-promotion
});

module.exports = {
  TRUST_TIERS,
  ALL_TRUST_TIERS,
  DEFAULT_TRUST_TIER,
  isValidTrustTier,
  TRUST_POLICY
};
