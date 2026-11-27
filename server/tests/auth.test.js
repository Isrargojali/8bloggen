// server/tests/auth.test.js

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";
process.env.ADMIN_SECRET_KEY = "test-admin-secret";

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const app = require("../index");
const User = require("../models/User");

// Fast hash for testing
const TEST_PASSWORD = "Password123!";
const TEST_HASH = bcrypt.hashSync(TEST_PASSWORD, 4);

describe("Authentication & Authorization Security Tests", () => {
  const originalFindOne = User.findOne;
  const originalFind = User.find;
  const originalFindById = User.findById;

  afterEach(() => {
    User.findOne = originalFindOne;
    User.find = originalFind;
    User.findById = originalFindById;
  });

  it("signup rejects when required fields are missing", async () => {
    const res = await request(app)
      .post("/api/auth/signup")
      .send({ email: "new@example.com" });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error, "Name, email, and password are required.");
  });

  it("signup rejects when user already exists", async () => {
    User.findOne = async () => ({
      _id: "507f1f77bcf86cd799439011",
      email: "existing@example.com",
    });

    const res = await request(app)
      .post("/api/auth/signup")
      .send({ name: "Existing", email: "existing@example.com", password: TEST_PASSWORD });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error, "User already exists");
  });

  it("signup successfully creates new contributor account", async () => {
    User.findOne = async () => null;
    const originalSave = User.prototype.save;
    User.prototype.save = async function () {
      this._id = "507f1f77bcf86cd799439099";
      return this;
    };

    try {
      const res = await request(app)
        .post("/api/auth/signup")
        .send({ name: "New Contributor", email: "newcontrib@example.com", password: TEST_PASSWORD });

      assert.strictEqual(res.status, 201);
      assert.ok(res.body.token);
      assert.strictEqual(res.body.message, "User created successfully!");
      assert.strictEqual(res.body.user.role, "writer");
      assert.strictEqual(res.body.user.isAdmin, false);
      assert.strictEqual(res.body.user.trustTier, "NEW");
    } finally {
      User.prototype.save = originalSave;
    }
  });

  it("valid user login succeeds and returns token", async () => {
    User.findOne = async () => ({
      _id: "507f1f77bcf86cd799439011",
      email: "user@example.com",
      password: TEST_HASH,
      name: "Test User",
      isAdmin: false,
      isBlocked: false,
    });

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "user@example.com", password: TEST_PASSWORD });

    assert.strictEqual(res.status, 200);
    assert.ok(res.body.token);
    assert.strictEqual(res.body.user.email, "user@example.com");
  });

  it("invalid password fails login with 400", async () => {
    User.findOne = async () => ({
      _id: "507f1f77bcf86cd799439011",
      email: "user@example.com",
      password: TEST_HASH,
      name: "Test User",
      isBlocked: false,
    });

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "user@example.com", password: "WrongPassword" });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error, "Invalid email or password");
  });

  it("blocked user cannot log in and receives restricted access 403 error", async () => {
    User.findOne = async () => ({
      _id: "507f1f77bcf86cd799439011",
      email: "blocked@example.com",
      password: TEST_HASH,
      name: "Blocked User",
      isBlocked: true, // Blocked user
    });

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "blocked@example.com", password: TEST_PASSWORD });

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error, "Account access is currently restricted.");
    assert.strictEqual(res.body.token, undefined);
  });

  it("protected route rejects request when token is missing", async () => {
    const res = await request(app).get("/api/auth/user");

    assert.strictEqual(res.status, 401);
    assert.ok(res.body.error.includes("Access denied"));
  });

  it("protected route rejects request when token is invalid", async () => {
    const res = await request(app)
      .get("/api/auth/user")
      .set("Authorization", "Bearer invalid-garbage-token");

    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.error, "Invalid or expired token.");
  });

  it("non-admin cannot access admin endpoints", async () => {
    const nonAdminToken = jwt.sign(
      { id: "507f1f77bcf86cd799439011", email: "user@example.com", isAdmin: false },
      process.env.JWT_SECRET
    );

    const res = await request(app)
      .get("/api/auth/admin/users")
      .set("Authorization", `Bearer ${nonAdminToken}`);

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error, "Access denied. Admin only.");
  });

  it("admin can access admin endpoints", async () => {
    const adminToken = jwt.sign(
      { id: "507f1f77bcf86cd799439012", email: "admin@example.com", isAdmin: true },
      process.env.JWT_SECRET
    );

    User.find = () => ({
      select: async () => [
        { _id: "1", name: "User 1", email: "user1@example.com" },
        { _id: "2", name: "Admin", email: "admin@example.com" },
      ],
    });

    const res = await request(app)
      .get("/api/auth/admin/users")
      .set("Authorization", `Bearer ${adminToken}`);

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.length, 2);
  });

  it("admin signup succeeds with valid adminKey", async () => {
    User.findOne = async () => null;
    const originalSave = User.prototype.save;
    User.prototype.save = async function () {
      this._id = "507f1f77bcf86cd799439098";
      return this;
    };

    try {
      const res = await request(app)
        .post("/api/auth/admin/signup")
        .send({
          name: "New Admin",
          email: "newadmin_keyed@example.com",
          password: TEST_PASSWORD,
          adminKey: "test-admin-secret"
        });

      assert.strictEqual(res.status, 201);
      assert.ok(res.body.token);
      assert.strictEqual(res.body.user.role, "admin");
      assert.strictEqual(res.body.user.isAdmin, true);
    } finally {
      User.prototype.save = originalSave;
    }
  });

  it("admin signup fails with 403 when adminKey is invalid", async () => {
    const res = await request(app)
      .post("/api/auth/admin/signup")
      .send({
        name: "Hacker Admin",
        email: "hacker@example.com",
        password: TEST_PASSWORD,
        adminKey: "wrong-admin-key"
      });

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error, "Invalid admin secret key.");
  });
});
