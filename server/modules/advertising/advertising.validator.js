// server/modules/advertising/advertising.validator.js

const { ALL_AD_PLACEMENTS } = require("../../domain/adPlacements");
const { ALL_CREATIVE_TYPES } = require("../../domain/creativeTypes");
const { ALL_PRICING_MODELS } = require("../../domain/pricingModels");

// Reject private and link-local IP blocks for destination URLs
function isPrivateOrLocalHost(hostname) {
  if (!hostname) return true;
  const lowerHost = hostname.toLowerCase();

  // Named local/internal hostnames
  if (
    lowerHost === "localhost" ||
    lowerHost.endsWith(".localhost") ||
    lowerHost.endsWith(".local") ||
    lowerHost.endsWith(".internal") ||
    lowerHost === "0.0.0.0" ||
    lowerHost === "127.0.0.1" ||
    lowerHost === "::1" ||
    lowerHost === "[::1]"
  ) {
    return true;
  }

  // IPv4 check
  const ipv4Match = lowerHost.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, b0, b1] = ipv4Match.map(Number);
    if (b0 === 0) return true; // 0.0.0.0/8
    if (b0 === 127) return true; // 127.0.0.0/8
    if (b0 === 10) return true; // 10.0.0.0/8
    if (b0 === 172 && b1 >= 16 && b1 <= 31) return true; // 172.16.0.0/12
    if (b0 === 192 && b1 === 168) return true; // 192.168.0.0/16
    if (b0 === 169 && b1 === 254) return true; // 169.254.0.0/16 Link-local / cloud metadata
  }

  return false;
}

/**
 * Validates advertiser destination URL for protocol and security.
 */
function validateDestinationUrl(urlString) {
  if (!urlString || typeof urlString !== "string") {
    throw new Error("Destination URL is required.");
  }

  const trimmed = urlString.trim();
  if (trimmed.length > 2048) {
    throw new Error("Destination URL exceeds maximum length of 2048 characters.");
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Invalid destination URL format.");
  }

  // Protocol check: only http and https allowed
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Destination URL must use http: or https: protocol.");
  }

  // Host check: reject private / local addresses
  if (isPrivateOrLocalHost(parsed.hostname)) {
    throw new Error("Destination URL must not point to localhost or private network address.");
  }

  return trimmed;
}

/**
 * Reject raw HTML, script injection, and embedded tags in text fields.
 */
function validatePlainText(text, fieldName = "Text") {
  if (!text) return "";
  if (typeof text !== "string") {
    throw new Error(`${fieldName} must be a string.`);
  }

  // Reject HTML tags
  const htmlTagRegex = /<[a-z/][\s\S]*>/i;
  if (htmlTagRegex.test(text)) {
    throw new Error(`${fieldName} cannot contain raw HTML or script tags.`);
  }

  return text.trim();
}

/**
 * Validates campaign creation / update payload.
 */
function validateCampaignPayload(payload) {
  const errors = [];

  if (!payload.name || typeof payload.name !== "string" || !payload.name.trim()) {
    errors.push("Campaign name is required.");
  }

  if (!payload.startAt) {
    errors.push("Campaign start date (startAt) is required.");
  }
  if (!payload.endAt) {
    errors.push("Campaign end date (endAt) is required.");
  }

  const startDate = new Date(payload.startAt);
  const endDate = new Date(payload.endAt);

  if (isNaN(startDate.getTime())) {
    errors.push("Invalid start date format.");
  }
  if (isNaN(endDate.getTime())) {
    errors.push("Invalid end date format.");
  }
  if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime()) && endDate < startDate) {
    errors.push("Campaign end date cannot be earlier than start date.");
  }

  if (payload.placements) {
    if (!Array.isArray(payload.placements)) {
      errors.push("Placements must be an array.");
    } else {
      for (const p of payload.placements) {
        if (!ALL_AD_PLACEMENTS.includes(p)) {
          errors.push(`Invalid placement key: ${p}`);
        }
      }
    }
  }

  if (payload.priority !== undefined) {
    const num = Number(payload.priority);
    if (isNaN(num) || num < 1 || num > 10) {
      errors.push("Priority must be a number between 1 and 10.");
    }
  }

  if (payload.pricingModel && !ALL_PRICING_MODELS.includes(payload.pricingModel)) {
    errors.push(`Invalid pricing model: ${payload.pricingModel}`);
  }

  if (errors.length > 0) {
    const error = new Error(errors.join(" "));
    error.errors = errors;
    throw error;
  }

  return true;
}

/**
 * Validates creative payload.
 */
function validateCreativePayload(payload) {
  const errors = [];

  if (!payload.headline || typeof payload.headline !== "string" || !payload.headline.trim()) {
    errors.push("Creative headline is required.");
  } else {
    try {
      validatePlainText(payload.headline, "Headline");
    } catch (e) {
      errors.push(e.message);
    }
  }

  if (payload.body) {
    try {
      validatePlainText(payload.body, "Body");
    } catch (e) {
      errors.push(e.message);
    }
  }

  if (payload.altText) {
    try {
      validatePlainText(payload.altText, "Alt text");
    } catch (e) {
      errors.push(e.message);
    }
  }

  if (!payload.destinationUrl) {
    errors.push("Creative destination URL is required.");
  } else {
    try {
      validateDestinationUrl(payload.destinationUrl);
    } catch (e) {
      errors.push(e.message);
    }
  }

  if (payload.type && !ALL_CREATIVE_TYPES.includes(payload.type)) {
    errors.push(`Invalid creative type: ${payload.type}`);
  }

  if (errors.length > 0) {
    const error = new Error(errors.join(" "));
    error.errors = errors;
    throw error;
  }

  return true;
}

module.exports = {
  validateDestinationUrl,
  validatePlainText,
  validateCampaignPayload,
  validateCreativePayload
};
