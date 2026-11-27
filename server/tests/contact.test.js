// server/tests/contact.test.js

const { describe, it, before, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const express = require("express");
const mongoose = require("mongoose");

const contactRoutes = require("../routes/contact");
const ContactMessage = require("../models/ContactMessage");
const CONTACT_LIMITS = require("../config/contactLimits");

describe("Editorial Contact Form & Anti-Spam Defenses Suite", () => {
  let app;

  const originalSave = ContactMessage.prototype.save;

  before(() => {
    app = express();
    app.set("trust proxy", 1);
    app.use(express.json());
    app.use("/api/contact", contactRoutes);
  });

  beforeEach(() => {
    contactRoutes._resetTestLogs();
  });

  afterEach(async () => {
    ContactMessage.prototype.save = originalSave;
  });

  it("rejects request missing name with 400", async () => {
    const res = await request(app)
      .post("/api/contact")
      .send({
        email: "reader@gilgit.org",
        reason: "General enquiry",
        message: "This is a detailed message inquiring about research references."
      });

    assert.strictEqual(res.status, 400);
    assert.match(res.body.error, /name is required/i);
  });

  it("rejects invalid email address format with 400", async () => {
    const res = await request(app)
      .post("/api/contact")
      .send({
        name: "Karim Khan",
        email: "not-an-email",
        reason: "General enquiry",
        message: "This is a detailed message inquiring about research references."
      });

    assert.strictEqual(res.status, 400);
    assert.match(res.body.error, /valid email address/i);
  });

  it("rejects invalid reason enum with 400", async () => {
    const res = await request(app)
      .post("/api/contact")
      .send({
        name: "Karim Khan",
        email: "karim@gilgit.org",
        reason: "Unlisted invalid reason",
        message: "This is a detailed message inquiring about research references."
      });

    assert.strictEqual(res.status, 400);
    assert.match(res.body.error, /valid enquiry reason/i);
  });

  it("rejects message shorter than 20 characters with 400", async () => {
    const res = await request(app)
      .post("/api/contact")
      .send({
        name: "Karim Khan",
        email: "karim@gilgit.org",
        reason: "General enquiry",
        message: "Too short"
      });

    assert.strictEqual(res.status, 400);
    assert.match(res.body.error, /at least 20 characters/i);
  });

  it("DEFENSE 1: silently succeeds with exact same 201 status and payload when honeypot is populated without saving to DB", async () => {
    let saveCalled = false;
    ContactMessage.prototype.save = async function () {
      saveCalled = true;
      return this;
    };

    const res = await request(app)
      .post("/api/contact")
      .set("X-Real-IP", "198.51.100.1")
      .send({
        name: "Bot Spammer",
        email: "bot@spam.com",
        reason: "General enquiry",
        message: "I am a bot attempting to send unsolicited spam across the web.",
        website: "https://spam-marketing-service.xyz"
      });

    // Identical status code and response payload
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(
      res.body.message,
      "Thank you — your message has been received. The editorial team will review it."
    );

    // Verified: NOT stored to ContactMessage
    assert.strictEqual(saveCalled, false);
  });

  it("DEFENSE 1: legacy honeypot field name is also trapped identically", async () => {
    let saveCalled = false;
    ContactMessage.prototype.save = async function () {
      saveCalled = true;
      return this;
    };

    const res = await request(app)
      .post("/api/contact")
      .set("X-Real-IP", "198.51.100.2")
      .send({
        name: "Bot Spammer",
        email: "bot2@spam.com",
        reason: "General enquiry",
        message: "I am a bot attempting to send unsolicited spam across the web.",
        honeypot: "https://spam-links.ru"
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(saveCalled, false);
  });

  it("successfully stores valid message and strips HTML tags", async () => {
    let savedDoc = null;
    ContactMessage.prototype.save = async function () {
      savedDoc = this;
      return this;
    };

    const res = await request(app)
      .post("/api/contact")
      .set("X-Real-IP", "198.51.100.3")
      .send({
        name: "<b>Fatima Zahra</b>",
        email: "FATIMA@gilgit.org",
        reason: "Article correction",
        articleUrl: "https://www.8bloggen.com/articles/hunza-history",
        message: "<script>alert('xss')</script>Found an archival source citation discrepancy in section 3 of the Hunza valley reference."
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.success, true);
    assert.match(res.body.message, /message has been received/i);

    assert.ok(savedDoc);
    assert.strictEqual(savedDoc.name, "Fatima Zahra"); // HTML tags stripped
    assert.strictEqual(savedDoc.email, "fatima@gilgit.org"); // lowercase
    assert.strictEqual(savedDoc.reason, "Article correction");
    assert.ok(!savedDoc.message.includes("<script>"));
    assert.strictEqual(savedDoc.status, "unread");
  });

  it("DEFENSE 2: enforces sliding window rate limit of 5 submissions, returning 429 & Retry-After on 6th", async () => {
    ContactMessage.prototype.save = async function () {
      return this;
    };

    const testIp = "203.0.113.50";

    // 1-5: All 5 legitimate submissions succeed
    for (let i = 1; i <= 5; i++) {
      const res = await request(app)
        .post("/api/contact")
        .set("X-Real-IP", testIp)
        .send({
          name: `Researcher ${i}`,
          email: `researcher${i}@gilgit.org`,
          reason: "General",
          message: `This is legitimate submission number ${i} for reference review.`
        });

      assert.strictEqual(res.status, 201, `Submission ${i} should succeed with 201`);
      assert.strictEqual(res.body.success, true);
    }

    // 6th submission from the same IP must be rate-limited (HTTP 429)
    const resBlocked = await request(app)
      .post("/api/contact")
      .set("X-Real-IP", testIp)
      .send({
        name: "Researcher 6",
        email: "researcher6@gilgit.org",
        reason: "General",
        message: "Attempting 6th submission which should trigger rate limiting."
      });

    assert.strictEqual(resBlocked.status, 429, "6th submission must return HTTP 429");
    assert.ok(resBlocked.headers["retry-after"], "Response must include Retry-After header");
    const retryAfter = parseInt(resBlocked.headers["retry-after"], 10);
    assert.ok(retryAfter > 0 && retryAfter <= 3600, "Retry-After must be within 1..3600 seconds");
    assert.strictEqual(resBlocked.body.error, CONTACT_LIMITS.RATE_LIMIT_ERROR_MESSAGE);

    // Another IP is completely unaffected
    const otherIpRes = await request(app)
      .post("/api/contact")
      .set("X-Real-IP", "203.0.113.99")
      .send({
        name: "Different User",
        email: "diff@gilgit.org",
        reason: "General",
        message: "This is a submission from an independent IP address."
      });

    assert.strictEqual(otherIpRes.status, 201, "Distinct IP must not be rate limited");
  });

  it("DEFENSE 2: honeypot hits consume a rate limit slot so bots burn their budget", async () => {
    ContactMessage.prototype.save = async function () {
      return this;
    };

    const botIp = "203.0.113.77";

    // 4 honeypot submissions
    for (let i = 1; i <= 4; i++) {
      const res = await request(app)
        .post("/api/contact")
        .set("X-Real-IP", botIp)
        .send({
          name: `Bot Spammer ${i}`,
          email: `bot${i}@spam.com`,
          reason: "General",
          message: `Bot spam message number ${i} with automated spam content.`,
          website: `http://spam-${i}.com`
        });
      assert.strictEqual(res.status, 201);
    }

    // 1 legitimate submission (5th slot consumed)
    const fifthRes = await request(app)
      .post("/api/contact")
      .set("X-Real-IP", botIp)
      .send({
        name: "Legit Human",
        email: "human@gilgit.org",
        reason: "General",
        message: "Fifth submission from the same IP address should succeed."
      });
    assert.strictEqual(fifthRes.status, 201);

    // 6th attempt (even honeypot) hits 429
    const sixthRes = await request(app)
      .post("/api/contact")
      .set("X-Real-IP", botIp)
      .send({
        name: "Bot Spammer 6",
        email: "bot6@spam.com",
        reason: "General",
        message: "Sixth attempt from this IP must be blocked by rate limit check first.",
        website: "http://spam-6.com"
      });
    assert.strictEqual(sixthRes.status, 429);
  });

  it("DEFENSE 2: sliding window accurately blocks at T+30min and permits at T+61min", async () => {
    ContactMessage.prototype.save = async function () {
      return this;
    };

    const slideIp = "203.0.113.150";
    const now = Date.now();

    // Scenario A: 5 submissions made 30 minutes ago (within rolling 60m)
    for (let i = 1; i <= 5; i++) {
      contactRoutes._testInjectSubmission({
        ip: slideIp,
        was_spam: false,
        created_at: new Date(now - 30 * 60 * 1000)
      });
    }

    // Attempt at T+30min must be BLOCKED (429)
    const resBlockedAt30m = await request(app)
      .post("/api/contact")
      .set("X-Real-IP", slideIp)
      .send({
        name: "Legit Human",
        email: "human@gilgit.org",
        reason: "General",
        message: "Attempting submission 30 minutes after 5 earlier ones."
      });
    assert.strictEqual(resBlockedAt30m.status, 429, "Submission at T+30m must be blocked");

    // Scenario B: Clear and seed 5 submissions made 61 minutes ago (outside rolling 60m)
    contactRoutes._resetTestLogs();
    for (let i = 1; i <= 5; i++) {
      contactRoutes._testInjectSubmission({
        ip: slideIp,
        was_spam: false,
        created_at: new Date(now - 61 * 60 * 1000)
      });
    }

    // Attempt at T+61min must be ACCEPTED (201)
    const resAcceptedAt61m = await request(app)
      .post("/api/contact")
      .set("X-Real-IP", slideIp)
      .send({
        name: "Legit Human",
        email: "human@gilgit.org",
        reason: "General",
        message: "Attempting submission 61 minutes after 5 earlier ones should succeed."
      });
    assert.strictEqual(resAcceptedAt61m.status, 201, "Submission at T+61m must be accepted");
  });
});
