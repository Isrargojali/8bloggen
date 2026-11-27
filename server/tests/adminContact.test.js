// server/tests/adminContact.test.js

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";
process.env.ADMIN_SECRET_KEY = "test-admin-secret";

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const app = require("../index");
const User = require("../models/User");
const ContactMessage = require("../models/ContactMessage");

describe("Phase 10.13.2 — Contact Inbox & Admin Operations Security Suite", () => {
  const originalUserFindById = User.findById;
  const originalContactFind = ContactMessage.find;
  const originalContactFindById = ContactMessage.findById;
  const originalContactCountDocuments = ContactMessage.countDocuments;
  const originalContactSave = ContactMessage.prototype.save;

  afterEach(() => {
    User.findById = originalUserFindById;
    ContactMessage.find = originalContactFind;
    ContactMessage.findById = originalContactFindById;
    ContactMessage.countDocuments = originalContactCountDocuments;
    ContactMessage.prototype.save = originalContactSave;
  });

  const adminUser = {
    _id: "507f1f77bcf86cd799439001",
    name: "Platform Admin",
    email: "admin@8bloggen.com",
    role: "admin",
    isAdmin: true,
    isBlocked: false,
  };

  const moderatorUser = {
    _id: "507f1f77bcf86cd799439002",
    name: "Desk Moderator",
    email: "moderator@8bloggen.com",
    role: "moderator",
    isAdmin: false,
    isBlocked: false,
  };

  const writerUser = {
    _id: "507f1f77bcf86cd799439003",
    name: "Community Writer",
    email: "writer@8bloggen.com",
    role: "writer",
    isAdmin: false,
    isBlocked: false,
  };

  const adminToken = jwt.sign(
    { id: adminUser._id, email: adminUser.email, role: "admin", isAdmin: true },
    process.env.JWT_SECRET
  );

  const moderatorToken = jwt.sign(
    { id: moderatorUser._id, email: moderatorUser.email, role: "moderator", isAdmin: false },
    process.env.JWT_SECRET
  );

  const writerToken = jwt.sign(
    { id: writerUser._id, email: writerUser.email, role: "writer", isAdmin: false },
    process.env.JWT_SECRET
  );

  const sampleContactMessage = {
    _id: new mongoose.Types.ObjectId("507f1f77bcf86cd799439011"),
    name: "Fatima Karim",
    email: "fatima@baltistan.org",
    reason: "Article correction",
    articleUrl: "https://www.8bloggen.com/articles/baltistan-history",
    message: "There is an archival reference discrepancy in section 2 regarding Shigar Fort.",
    status: "unread",
    ipAddress: "192.168.1.50",
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    createdAt: new Date("2026-10-10T08:00:00Z"),
    updatedAt: new Date("2026-10-10T08:00:00Z")
  };

  // 1. Role-Based Access Control (RBAC) Tests
  it("rejects unauthenticated request to /api/admin/contact with 401", async () => {
    const res = await request(app).get("/api/admin/contact");
    assert.strictEqual(res.status, 401);
  });

  it("rejects writer access to /api/admin/contact with 403", async () => {
    User.findById = () => ({
      select: () => Promise.resolve({ ...writerUser })
    });

    const res = await request(app)
      .get("/api/admin/contact")
      .set("Authorization", `Bearer ${writerToken}`);

    assert.strictEqual(res.status, 403);
    assert.match(res.body.error, /Platform Admin role required/i);
  });

  it("rejects moderator access to /api/admin/contact with 403 (strictly admin-only)", async () => {
    User.findById = () => ({
      select: () => Promise.resolve({ ...moderatorUser })
    });

    const res = await request(app)
      .get("/api/admin/contact")
      .set("Authorization", `Bearer ${moderatorToken}`);

    assert.strictEqual(res.status, 403);
    assert.match(res.body.error, /Platform Admin role required/i);
  });

  // 2. Admin List Endpoint & Privacy Projections
  it("allows admin to list contact submissions and enforces data minimization (no IP or UserAgent)", async () => {
    User.findById = () => ({
      select: () => Promise.resolve({ ...adminUser })
    });

    ContactMessage.find = () => ({
      select: () => ({
        sort: () => ({
          skip: () => ({
            limit: () => ({
              lean: () => Promise.resolve([sampleContactMessage])
            })
          })
        })
      })
    });
    ContactMessage.countDocuments = () => Promise.resolve(1);

    const res = await request(app)
      .get("/api/admin/contact")
      .set("Authorization", `Bearer ${adminToken}`);

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    assert.strictEqual(res.body.data.length, 1);

    const item = res.body.data[0];
    assert.strictEqual(item.name, "Fatima Karim");
    assert.strictEqual(item.email, "fatima@baltistan.org");
    assert.strictEqual(item.status, "UNREAD"); // normalized
    assert.ok(item.messagePreview.includes("archival reference discrepancy"));

    // Privacy Verification: network telemetry strictly omitted
    assert.strictEqual(item.ipAddress, undefined);
    assert.strictEqual(item.userAgent, undefined);
  });

  // 3. Detail Endpoint Tests
  it("allows admin to retrieve full message detail without exposing technical network metadata", async () => {
    User.findById = () => ({
      select: () => Promise.resolve({ ...adminUser })
    });

    ContactMessage.findById = () => ({
      select: () => ({
        populate: () => ({
          lean: () => Promise.resolve(sampleContactMessage)
        })
      })
    });

    const res = await request(app)
      .get(`/api/admin/contact/${sampleContactMessage._id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.name, "Fatima Karim");
    assert.strictEqual(res.body.data.message, sampleContactMessage.message);
    assert.strictEqual(res.body.data.articleUrl, sampleContactMessage.articleUrl);

    // Privacy Verification
    assert.strictEqual(res.body.data.ipAddress, undefined);
    assert.strictEqual(res.body.data.userAgent, undefined);
  });

  it("detail endpoint safely rejects malformed ObjectId with 400", async () => {
    User.findById = () => ({
      select: () => Promise.resolve({ ...adminUser })
    });

    const res = await request(app)
      .get("/api/admin/contact/not-a-valid-object-id")
      .set("Authorization", `Bearer ${adminToken}`);

    assert.strictEqual(res.status, 400);
    assert.match(res.body.error, /invalid contact message id/i);
  });

  it("detail endpoint returns 404 for non-existent contact message", async () => {
    User.findById = () => ({
      select: () => Promise.resolve({ ...adminUser })
    });

    ContactMessage.findById = () => ({
      select: () => ({
        populate: () => ({
          lean: () => Promise.resolve(null)
        })
      })
    });

    const res = await request(app)
      .get("/api/admin/contact/507f1f77bcf86cd799439099")
      .set("Authorization", `Bearer ${adminToken}`);

    assert.strictEqual(res.status, 404);
    assert.match(res.body.error, /not found/i);
  });

  // 4. Status Transition Tests
  it("allows admin to update message status UNREAD -> READ", async () => {
    User.findById = () => ({
      select: () => Promise.resolve({ ...adminUser })
    });

    const doc = {
      ...sampleContactMessage,
      status: "UNREAD",
      save: async function () { return this; }
    };
    ContactMessage.findById = () => Promise.resolve(doc);

    const res = await request(app)
      .patch(`/api/admin/contact/${sampleContactMessage._id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "READ" });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.status, "READ");
    assert.strictEqual(doc.status, "read");
    assert.ok(doc.lastStatusChangedAt instanceof Date);
  });

  it("allows admin to reopen a RESOLVED message back to READ", async () => {
    User.findById = () => ({
      select: () => Promise.resolve({ ...adminUser })
    });

    const doc = {
      ...sampleContactMessage,
      status: "RESOLVED",
      save: async function () { return this; }
    };
    ContactMessage.findById = () => Promise.resolve(doc);

    const res = await request(app)
      .patch(`/api/admin/contact/${sampleContactMessage._id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "READ" });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.status, "READ");
    assert.strictEqual(doc.status, "read");
  });

  it("rejects invalid status string with 400", async () => {
    User.findById = () => ({
      select: () => Promise.resolve({ ...adminUser })
    });

    const doc = {
      ...sampleContactMessage,
      status: "UNREAD",
      save: async function () { return this; }
    };
    ContactMessage.findById = () => Promise.resolve(doc);

    const res = await request(app)
      .patch(`/api/admin/contact/${sampleContactMessage._id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "INVALID_STATUS" });

    assert.strictEqual(res.status, 400);
    assert.match(res.body.error, /invalid status/i);
  });

  // 5. Public API Privacy Isolation
  it("verifies public API endpoints never leak stored contact messages", async () => {
    // Attempting GET on /api/contact should fail (only POST is mounted publicly)
    const res = await request(app).get("/api/contact");
    assert.strictEqual(res.status, 404);
  });

  // 6. Article URL Security Validation in Public Submission
  it("rejects contact submission with javascript: in articleUrl with 400", async () => {
    const res = await request(app)
      .post("/api/contact")
      .send({
        name: "Security Tester",
        email: "test@8bloggen.com",
        reason: "Article correction",
        articleUrl: "javascript:alert(document.cookie)",
        message: "Reporting a script injection vector in the article reference link."
      });

    assert.strictEqual(res.status, 400);
    assert.match(res.body.error, /http: or https: protocol/i);
  });

  it("rejects contact submission with data: in articleUrl with 400", async () => {
    const res = await request(app)
      .post("/api/contact")
      .send({
        name: "Security Tester",
        email: "test@8bloggen.com",
        reason: "Article correction",
        articleUrl: "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
        message: "Reporting a data URI scheme vector in the article link parameter."
      });

    assert.strictEqual(res.status, 400);
    assert.match(res.body.error, /http: or https: protocol/i);
  });

  it("rejects contact submission with protocol-relative // in articleUrl with 400", async () => {
    const res = await request(app)
      .post("/api/contact")
      .send({
        name: "Security Tester",
        email: "test@8bloggen.com",
        reason: "Article correction",
        articleUrl: "//attacker.com/malicious-target",
        message: "Reporting a protocol-relative URL scheme vector."
      });

    assert.strictEqual(res.status, 400);
    assert.match(res.body.error, /protocol-relative/i);
  });

  it("accepts valid https URL in articleUrl with 201", async () => {
    ContactMessage.prototype.save = async function () { return this; };

    const res = await request(app)
      .post("/api/contact")
      .send({
        name: "Scholar Contributor",
        email: "scholar@gilgit.org",
        reason: "Article correction",
        articleUrl: "https://www.8bloggen.com/articles/passu-glacier",
        message: "Detailed update on the Passu glacier reference documentation."
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.success, true);
  });
});
