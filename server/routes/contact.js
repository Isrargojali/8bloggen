// server/routes/contact.js

const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const ContactMessage = require("../models/ContactMessage");
const ContactSubmissionLog = require("../models/ContactSubmissionLog");
const CONTACT_LIMITS = require("../config/contactLimits");

const VALID_REASONS = new Set([
  "General",
  "Corrections",
  "Contribution",
  "Organisation",
  "General enquiry",
  "Article correction",
  "Contribution help",
  "Organization enquiry",
  "Organisation enquiry",
  "Technical issue",
  "general",
  "correction",
  "corrections",
  "contribution",
  "organization",
  "organisation",
  "technical"
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Normalizes IPv4 and IPv6 addresses for consistent rate limiting.
 */
function normalizeIp(ip) {
  if (!ip || typeof ip !== "string") return "127.0.0.1";
  const trimmed = ip.trim();
  if (trimmed === "::1" || trimmed === "::ffff:127.0.0.1") return "127.0.0.1";
  if (trimmed.startsWith("::ffff:")) return trimmed.replace("::ffff:", "");
  return trimmed;
}

/**
 * Resolves trusted client IP from Nginx / reverse proxy headers.
 *
 * Security Rationale:
 * On this host architecture (Nginx -> Express:5000), Nginx is configured with:
 *   proxy_set_header X-Real-IP $remote_addr;
 *   proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
 *
 * In Nginx, $remote_addr is the kernel socket address of the client connection.
 * Nginx overwrites X-Real-IP with $remote_addr, preventing client-side header spoofing.
 * In Express, app.set('trust proxy', 1) is enabled, meaning req.ip resolves to the
 * single trusted hop appended by Nginx.
 */
function getClientIp(req) {
  // 1. Explicit Nginx trusted header
  const realIp = req.headers["x-real-ip"];
  if (realIp && typeof realIp === "string" && realIp.trim()) {
    return normalizeIp(realIp);
  }

  // 2. Express req.ip (1 trusted hop via app.set('trust proxy', 1))
  if (req.ip && typeof req.ip === "string" && req.ip.trim()) {
    return normalizeIp(req.ip);
  }

  // 3. Direct socket connection fallback
  const socketIp = req.socket?.remoteAddress;
  if (socketIp && typeof socketIp === "string" && socketIp.trim()) {
    return normalizeIp(socketIp);
  }

  return "127.0.0.1";
}

/**
 * Strips HTML tags and excessive whitespace
 */
function stripHtmlTags(str) {
  if (typeof str !== "string") return "";
  return str
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Validates article URL strictly: allows only http: and https: schemes,
 * rejects javascript:, data:, file:, ftp:, and protocol-relative (//) URLs.
 */
function validateArticleUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") {
    return { valid: true, url: "" };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: true, url: "" };
  }
  if (trimmed.length > 1000) {
    return { valid: false, error: "Article URL must not exceed 1000 characters." };
  }
  if (trimmed.startsWith("//")) {
    return { valid: false, error: "Protocol-relative URLs are not permitted. Please use http:// or https://." };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, error: "Article URL must use http: or https: protocol." };
    }
    return { valid: true, url: trimmed };
  } catch {
    return { valid: false, error: "Please enter a valid URL (e.g. https://www.8bloggen.com/articles/sample)." };
  }
}

/**
 * Privacy-preserving audit logging: logs outcome, masked IP, and timestamp only.
 * Never logs user name, email, article URL, or message body.
 */
function logContactAudit(outcome, clientIp, extra = "") {
  const maskedIp = clientIp.includes(".")
    ? clientIp.replace(/(\d+)\.(\d+)\.(\d+)\.(\d+)/, "$1.$2.xxx.xxx")
    : clientIp.replace(/(:[0-9a-fA-F]+){1,4}$/, ":xxxx:xxxx");
  const suffix = extra ? ` ${extra}` : "";
  console.log(`[Contact Audit] timestamp=${new Date().toISOString()} outcome=${outcome} ip=${maskedIp}${suffix}`);
}

// In-memory test store used ONLY in unit tests when MongoDB is disconnected
const testSubmissionLogs = [];

async function recordSubmissionLog({ ip, was_spam, created_at }) {
  if (mongoose.connection && mongoose.connection.readyState === 1) {
    return await ContactSubmissionLog.create({ ip, was_spam, created_at });
  }
  const doc = { ip, was_spam, created_at: created_at || new Date() };
  testSubmissionLogs.push(doc);
  return doc;
}

async function getRecentSubmissions(clientIp, windowStart) {
  if (mongoose.connection && mongoose.connection.readyState === 1) {
    return await ContactSubmissionLog.find({
      ip: clientIp,
      created_at: { $gte: windowStart }
    }).sort({ created_at: 1 });
  }
  return testSubmissionLogs
    .filter(entry => entry.ip === clientIp && entry.created_at >= windowStart)
    .sort((a, b) => a.created_at.getTime() - b.created_at.getTime());
}

async function performOpportunisticCleanup(cleanupThreshold) {
  if (mongoose.connection && mongoose.connection.readyState === 1) {
    try {
      await ContactSubmissionLog.deleteMany({ created_at: { $lt: cleanupThreshold } });
    } catch (err) {
      // Non-fatal background cleanup error
    }
  } else {
    for (let i = testSubmissionLogs.length - 1; i >= 0; i--) {
      if (testSubmissionLogs[i].created_at < cleanupThreshold) {
        testSubmissionLogs.splice(i, 1);
      }
    }
  }
}

/**
 * POST /api/contact
 * Public editorial contact form handler with two layers of anti-spam defense:
 * 1. Server-side sliding-window rate limit (at most 5 per rolling 60m window per IP)
 * 2. Invisible CSS-only honeypot (traps automated bots without human friction)
 */
router.post("/", async (req, res) => {
  try {
    const clientIp = getClientIp(req);
    const now = new Date();
    const windowStart = new Date(now.getTime() - CONTACT_LIMITS.WINDOW_MS);
    const cleanupThreshold = new Date(now.getTime() - CONTACT_LIMITS.CLEANUP_THRESHOLD_MS);

    // Opportunistic cleanup: purge rows older than 24 hours
    performOpportunisticCleanup(cleanupThreshold);

    // ------------------------------------------------------------------------
    // DEFENSE 2: Durable Rolling 60-Minute Rate Limit Check (Server Only)
    // Enforced in submission handler before any payload processing.
    // ------------------------------------------------------------------------
    const windowSubmissions = await getRecentSubmissions(clientIp, windowStart);

    if (windowSubmissions.length >= CONTACT_LIMITS.MAX_SUBMISSIONS) {
      // Honeypot hits and rate-limited requests both consume slots.
      // Log this rate-limited attempt so the count stays honest
      await recordSubmissionLog({
        ip: clientIp,
        was_spam: false,
        created_at: now
      });

      // Calculate sliding window retry duration based on oldest blocking submission
      const oldestBlocking = windowSubmissions[windowSubmissions.length - CONTACT_LIMITS.MAX_SUBMISSIONS];
      const expiryMs = oldestBlocking.created_at.getTime() + CONTACT_LIMITS.WINDOW_MS;
      const retryAfterSeconds = Math.max(1, Math.ceil((expiryMs - now.getTime()) / 1000));

      res.set("Retry-After", String(retryAfterSeconds));
      logContactAudit("rate_limited_429", clientIp, `retryAfter=${retryAfterSeconds}s`);

      return res.status(429).json({
        error: CONTACT_LIMITS.RATE_LIMIT_ERROR_MESSAGE
      });
    }

    // ------------------------------------------------------------------------
    // DEFENSE 1: Honeypot Verification (Client + Server)
    // ------------------------------------------------------------------------
    const honeypotVal = (req.body?.website || req.body?.honeypot || "");
    const isHoneypotTriggered = typeof honeypotVal === "string" && honeypotVal.trim().length > 0;

    if (isHoneypotTriggered) {
      // Honeypot hit consumes one rate-limit slot; logged with was_spam=true
      await recordSubmissionLog({
        ip: clientIp,
        was_spam: true,
        created_at: now
      });

      logContactAudit("honeypot_discarded", clientIp);

      // Discard message: do not store in ContactMessage, do not send email.
      // Respond with EXACT same success response and HTTP 201 status code as real submission.
      return res.status(201).json({
        success: true,
        message: "Thank you — your message has been received. The editorial team will review it."
      });
    }

    // ------------------------------------------------------------------------
    // Server-Side Payload Hardening & Validation
    // ------------------------------------------------------------------------
    const { name, email, reason, articleUrl, message } = req.body || {};

    // 1. Name validation
    if (!name || typeof name !== "string") {
      return res.status(400).json({ error: "Your name is required." });
    }
    const cleanName = stripHtmlTags(name);
    if (cleanName.length < 1 || cleanName.length > 100) {
      return res.status(400).json({ error: "Name must be between 1 and 100 characters." });
    }

    // 2. Email validation
    if (!email || typeof email !== "string") {
      return res.status(400).json({ error: "A valid email address is required." });
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 255) {
      return res.status(400).json({ error: "Please enter a valid email address (e.g. user@domain.com)." });
    }

    // 3. Reason validation
    if (!reason || typeof reason !== "string" || !VALID_REASONS.has(reason.trim())) {
      return res.status(400).json({
        error: "Please select a valid enquiry reason from the list."
      });
    }
    const cleanReason = reason.trim();

    // 4. Article URL validation (optional, max 1000, http/https only)
    let cleanArticleUrl = "";
    if (articleUrl && typeof articleUrl === "string" && articleUrl.trim()) {
      const urlCheck = validateArticleUrl(articleUrl);
      if (!urlCheck.valid) {
        return res.status(400).json({ error: urlCheck.error });
      }
      cleanArticleUrl = urlCheck.url;
    }

    // 5. Message validation (min 20, max 5000)
    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "A message is required." });
    }
    const cleanMessage = stripHtmlTags(message);
    if (cleanMessage.length < 20) {
      return res.status(400).json({
        error: "Message must be at least 20 characters in length."
      });
    }
    if (cleanMessage.length > 5000) {
      return res.status(400).json({
        error: "Message must not exceed 5000 characters."
      });
    }

    // ------------------------------------------------------------------------
    // Delivery: Persist to ContactMessage in MongoDB
    // ------------------------------------------------------------------------
    const newEntry = new ContactMessage({
      name: cleanName,
      email: cleanEmail,
      reason: cleanReason,
      articleUrl: cleanArticleUrl,
      message: cleanMessage,
      status: "unread",
      ipAddress: "",
      userAgent: ""
    });

    await newEntry.save();

    // Consume one rate limit slot for legitimate submission
    await recordSubmissionLog({
      ip: clientIp,
      was_spam: false,
      created_at: now
    });

    logContactAudit("accepted_201", clientIp);

    return res.status(201).json({
      success: true,
      message: "Thank you — your message has been received. The editorial team will review it."
    });
  } catch (err) {
    console.error("Failed to process contact form submission:", err.message);
    return res.status(500).json({
      error: "An unexpected error occurred while processing your message. Please try again."
    });
  }
});

// Export helper for direct unit testing of IP resolution and rate limit math
router._getClientIp = getClientIp;
router._resetTestLogs = () => { testSubmissionLogs.length = 0; };
router._testInjectSubmission = (entry) => {
  testSubmissionLogs.push({
    ip: entry.ip,
    was_spam: entry.was_spam || false,
    created_at: entry.created_at || new Date()
  });
};

module.exports = router;
