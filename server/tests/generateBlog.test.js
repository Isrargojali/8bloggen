// server/tests/generateBlog.test.js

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

describe("AI Generate Blog Endpoint Protection Tests", () => {
  it("unauthenticated request is rejected with 401", async () => {
    const res = await request(app)
      .post("/api/generate-blog")
      .send({ keyword: "Tourism in Hunza" });

    assert.strictEqual(res.status, 401);
    assert.ok(res.body.error);
  });

  it("request with invalid token is rejected with 401", async () => {
    const res = await request(app)
      .post("/api/generate-blog")
      .set("Authorization", "Bearer bad-token")
      .send({ keyword: "Tourism in Hunza" });

    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.error, "Invalid or expired token.");
  });

  it("authenticated request passes authMiddleware (verifying keyword validation or execution)", async () => {
    // If no keyword provided, returns 400 (which confirms authMiddleware passed)
    const res = await request(app)
      .post("/api/generate-blog")
      .set("Authorization", `Bearer ${validToken}`)
      .send({});

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error, "Keyword is required");
  });
});
