// server/tests/adminUsers.test.js

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";
process.env.ADMIN_SECRET_KEY = "test-admin-secret";

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../index");
const User = require("../models/User");

describe("Admin User Management & Role Security Tests", () => {
  const originalFind = User.find;
  const originalFindById = User.findById;
  const originalFindOne = User.findOne;
  const originalCountDocuments = User.countDocuments;

  afterEach(() => {
    User.find = originalFind;
    User.findById = originalFindById;
    User.findOne = originalFindOne;
    User.countDocuments = originalCountDocuments;
  });

  const adminUser = {
    _id: "507f1f77bcf86cd799439001",
    name: "Platform Admin",
    email: "admin@8bloggen.com",
    role: "admin",
    isAdmin: true,
    isBlocked: false,
  };

  const regularUser = {
    _id: "507f1f77bcf86cd799439002",
    name: "Staff Writer",
    email: "writer@8bloggen.com",
    role: "writer",
    isAdmin: false,
    isBlocked: false,
  };

  const targetUser = {
    _id: "507f1f77bcf86cd799439003",
    name: "Target Contributor",
    email: "target@8bloggen.com",
    role: "writer",
    isAdmin: false,
    isBlocked: false,
    save: async function () { return this; }
  };

  const adminToken = jwt.sign(
    { id: adminUser._id, email: adminUser.email, role: "admin", isAdmin: true },
    process.env.JWT_SECRET
  );

  const writerToken = jwt.sign(
    { id: regularUser._id, email: regularUser.email, role: "writer", isAdmin: false },
    process.env.JWT_SECRET
  );

  it("anonymous user cannot list admin users (401)", async () => {
    const res = await request(app).get("/api/admin/users");
    assert.strictEqual(res.status, 401);
  });

  it("regular writer cannot list admin users (403)", async () => {
    User.findById = () => ({
      select: () => Promise.resolve({ ...regularUser })
    });

    const res = await request(app)
      .get("/api/admin/users")
      .set("Authorization", `Bearer ${writerToken}`);
    assert.strictEqual(res.status, 403);
  });

  it("admin can list users without leaking password hashes", async () => {
    User.findById = () => ({
      select: () => Promise.resolve({ ...adminUser })
    });

    User.find = () => ({
      select: () => ({
        sort: () => ({
          skip: () => ({
            limit: () => ({
              lean: () => Promise.resolve([
                {
                  _id: targetUser._id,
                  name: targetUser.name,
                  email: targetUser.email,
                  role: targetUser.role,
                  isAdmin: targetUser.isAdmin,
                  isBlocked: false,
                  // Ensure no password field
                }
              ])
            })
          })
        })
      })
    });

    User.countDocuments = async () => 1;

    const res = await request(app)
      .get("/api/admin/users")
      .set("Authorization", `Bearer ${adminToken}`);

    assert.strictEqual(res.status, 200);
    assert.ok(res.body.users);
    assert.strictEqual(res.body.users.length, 1);
    assert.strictEqual(res.body.users[0].password, undefined);
    assert.strictEqual(res.body.users[0].email, "target@8bloggen.com");
  });

  it("admin can update user role to moderator", async () => {
    User.findById = (id) => {
      if (String(id) === String(adminUser._id)) {
        return { select: () => Promise.resolve({ ...adminUser }) };
      }
      return Promise.resolve({
        ...targetUser,
        save: async function () { return this; }
      });
    };

    const res = await request(app)
      .patch(`/api/admin/users/${targetUser._id}/role`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "moderator" });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.user.role, "moderator");
  });

  it("admin cannot demote their own account (prevents lockout)", async () => {
    User.findById = (id) => {
      if (String(id) === String(adminUser._id)) {
        return {
          ...adminUser,
          select: () => Promise.resolve({ ...adminUser }),
          save: async function () { return this; }
        };
      }
      return Promise.resolve(null);
    };

    const res = await request(app)
      .patch(`/api/admin/users/${adminUser._id}/role`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "writer" });

    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.includes("own"));
  });

  it("admin cannot block their own account (prevents lockout)", async () => {
    User.findById = (id) => {
      if (String(id) === String(adminUser._id)) {
        return {
          ...adminUser,
          select: () => Promise.resolve({ ...adminUser }),
          save: async function () { return this; }
        };
      }
      return Promise.resolve(null);
    };

    const res = await request(app)
      .patch(`/api/admin/users/${adminUser._id}/block`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isBlocked: true });

    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.includes("own"));
  });

  it("deprecated admin signup returns 410 Gone", async () => {
    const res = await request(app)
      .post("/api/auth/admin/signup")
      .send({ email: "newadmin@example.com", password: "Password123!" });

    assert.strictEqual(res.status, 410);
    assert.ok(res.body.error.includes("deprecated") || res.body.error.includes("disabled"));
  });
});
