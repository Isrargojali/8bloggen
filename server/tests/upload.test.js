// server/tests/upload.test.js

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";

const { describe, it } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../index");

const validToken = jwt.sign(
  { id: "507f1f77bcf86cd799439011", email: "user@example.com", isAdmin: false },
  process.env.JWT_SECRET
);

describe("File Upload Security & Validation Tests", () => {
  it("rejects unsupported file MIME type / extension (e.g. text/plain or .exe/.txt)", async () => {
    const maliciousFile = Buffer.from("console.log('malicious script')");

    const res = await request(app)
      .post("/api/blogs/create")
      .set("Authorization", `Bearer ${validToken}`)
      .field("title", "Test Upload Blog")
      .field("content", "Testing upload")
      .attach("image", maliciousFile, {
        filename: "script.txt",
        contentType: "text/plain",
      });

    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error);
    assert.ok(res.body.error.includes("File type not allowed"));
  });

  it("rejects file exceeding 10MB limit", async () => {
    // 10.5 MB buffer of dummy bytes
    const oversizedBuffer = Buffer.alloc(10.5 * 1024 * 1024);

    const res = await request(app)
      .post("/api/blogs/create")
      .set("Authorization", `Bearer ${validToken}`)
      .field("title", "Test Oversized Blog")
      .field("content", "Testing oversized file")
      .attach("image", oversizedBuffer, {
        filename: "giant.png",
        contentType: "image/png",
      });

    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error);
    assert.ok(res.body.error.includes("limit") || res.body.error.includes("10MB"));
  });
});
