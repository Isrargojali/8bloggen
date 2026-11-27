// server/tests/blogs.test.js

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../index");
const Blog = require("../models/Blog");

const USER_ID = "507f1f77bcf86cd799439011";
const OTHER_USER_ID = "507f1f77bcf86cd799439022";
const ADMIN_ID = "507f1f77bcf86cd799439099";

const userToken = jwt.sign(
  { id: USER_ID, email: "author@example.com", isAdmin: false },
  process.env.JWT_SECRET
);

const otherUserToken = jwt.sign(
  { id: OTHER_USER_ID, email: "other@example.com", isAdmin: false },
  process.env.JWT_SECRET
);

const adminToken = jwt.sign(
  { id: ADMIN_ID, email: "admin@example.com", isAdmin: true },
  process.env.JWT_SECRET
);

describe("Blog Authorization & Permissions Security Tests", () => {
  const originalFindById = Blog.findById;

  afterEach(() => {
    Blog.findById = originalFindById;
  });

  it("anonymous user cannot create blog (401)", async () => {
    const res = await request(app)
      .post("/api/blogs/create")
      .field("title", "Anonymous Blog")
      .field("content", "This should fail");

    assert.strictEqual(res.status, 401);
  });

  it("user can update their own blog", async () => {
    const mockBlog = {
      _id: "blog-123",
      title: "Original Title",
      content: "Original Content",
      tags: ["tag1"],
      author: { toString: () => USER_ID },
      save: async function () { return this; },
    };

    Blog.findById = async () => mockBlog;

    const res = await request(app)
      .put("/api/blogs/blog-123")
      .set("Authorization", `Bearer ${userToken}`)
      .field("title", "Updated Title")
      .field("content", "Updated Content")
      .field("tags", "tag1, tag2");

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.message, "Blog updated successfully");
  });

  it("user cannot update another user's blog (403)", async () => {
    const mockBlog = {
      _id: "blog-123",
      title: "Author's Blog",
      content: "Original Content",
      tags: ["tag1"],
      author: { toString: () => USER_ID }, // Owned by USER_ID
      save: async function () { return this; },
    };

    Blog.findById = async () => mockBlog;

    // otherUser attempts to update USER_ID's blog
    const res = await request(app)
      .put("/api/blogs/blog-123")
      .set("Authorization", `Bearer ${otherUserToken}`)
      .field("title", "Hacked Title")
      .field("content", "Hacked Content")
      .field("tags", "tag1");

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error, "Unauthorized to edit this blog");
  });

  it("admin can update any user's blog", async () => {
    const mockBlog = {
      _id: "blog-123",
      title: "User Blog",
      content: "Original Content",
      tags: ["tag1"],
      author: { toString: () => USER_ID }, // Owned by USER_ID
      save: async function () { return this; },
    };

    Blog.findById = async () => mockBlog;

    const res = await request(app)
      .put("/api/blogs/blog-123")
      .set("Authorization", `Bearer ${adminToken}`)
      .field("title", "Admin Moderated Title")
      .field("content", "Moderated Content")
      .field("tags", "moderated");

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.message, "Blog updated successfully");
  });

  it("admin can delete any user's blog", async () => {
    let deleted = false;
    const mockBlog = {
      _id: "blog-123",
      author: { toString: () => USER_ID },
      deleteOne: async () => { deleted = true; },
    };

    Blog.findById = async () => mockBlog;

    const res = await request(app)
      .delete("/api/blogs/blog-123")
      .set("Authorization", `Bearer ${adminToken}`);

    assert.strictEqual(res.status, 200);
    assert.strictEqual(deleted, true);
    assert.strictEqual(res.body.message, "Blog deleted successfully");
  });
});
