// server/tests/migration.test.js

process.env.NODE_ENV = "test";

const { describe, it } = require("node:test");
const assert = require("node:assert");
const { calculateMigrationPlan } = require("../../scripts/migrateBlogsToArticles");
const { VERIFICATION_STATES } = require("../domain/verificationStates");
const { ARTICLE_STATUSES } = require("../domain/articleStatus");

describe("Legacy Blog to Article Migration Calculation Tests", () => {
  const sampleLegacyBlogs = [
    {
      _id: "507f1f77bcf86cd799439011",
      title: "Ancient Rock Art of Chilas",
      content: "<p>Thousands of petroglyphs carved along the Indus River...</p>",
      tags: ["chilas", "archeology", "petroglyphs"],
      author: { _id: "user-1", name: "Local Historian" },
      image: "1743000000-rock-art.jpg",
      createdAt: new Date("2024-05-10T10:00:00Z"),
      updatedAt: new Date("2024-05-12T14:30:00Z")
    },
    {
      _id: "507f1f77bcf86cd799439022",
      title: "Ancient Rock Art of Chilas", // Same title to test collision
      content: "<p>Second perspective on Chilas petroglyphs...</p>",
      tags: ["history"],
      author: "user-2",
      image: "",
      createdAt: new Date("2024-06-01T12:00:00Z"),
      updatedAt: new Date("2024-06-01T12:00:00Z")
    }
  ];

  const mockCategories = [
    { _id: "cat-history-id", key: "history", name: "History & Timeline" },
    { _id: "cat-places-id", key: "places", name: "Places" }
  ];

  it("calculates accurate field mappings from legacy Blog to Article schema", () => {
    const plan = calculateMigrationPlan(sampleLegacyBlogs, mockCategories, new Set());

    assert.strictEqual(plan.length, 2);

    const first = plan[0];
    assert.strictEqual(first.legacyBlogId, "507f1f77bcf86cd799439011");
    assert.strictEqual(first.originalTitle, "Ancient Rock Art of Chilas");
    assert.strictEqual(first.proposedSlug, "ancient-rock-art-of-chilas");
    assert.strictEqual(first.authorId, "user-1");
    assert.strictEqual(first.tagsCount, 3);
    assert.strictEqual(first.hasImage, true);
    assert.strictEqual(first.imageFile, "1743000000-rock-art.jpg");
    assert.strictEqual(first.proposedStatus, ARTICLE_STATUSES.PUBLISHED);
    assert.strictEqual(first.createdAt.toISOString(), "2024-05-10T10:00:00.000Z");
  });

  it("flags legacy blogs as CATEGORY_REVIEW_REQUIRED rather than guessing silently", () => {
    const plan = calculateMigrationPlan(sampleLegacyBlogs, mockCategories, new Set());

    for (const item of plan) {
      assert.strictEqual(item.categoryStatus, "CATEGORY_REVIEW_REQUIRED");
    }
  });

  it("marks all migrated legacy content as LEGACY_UNVERIFIED", () => {
    const plan = calculateMigrationPlan(sampleLegacyBlogs, mockCategories, new Set());

    for (const item of plan) {
      assert.strictEqual(item.verificationStatus, VERIFICATION_STATES.LEGACY_UNVERIFIED);
    }
  });

  it("detects and handles slug collision by generating unique suffixed slug", () => {
    const plan = calculateMigrationPlan(sampleLegacyBlogs, mockCategories, new Set());

    assert.strictEqual(plan[0].proposedSlug, "ancient-rock-art-of-chilas");
    assert.strictEqual(plan[0].hadSlugCollision, false);

    assert.strictEqual(plan[1].proposedSlug, "ancient-rock-art-of-chilas-2");
    assert.strictEqual(plan[1].hadSlugCollision, true);
  });

  it("ensures source legacy blog objects are NOT mutated during calculation", () => {
    const blogCopy = JSON.parse(JSON.stringify(sampleLegacyBlogs[0]));
    calculateMigrationPlan(sampleLegacyBlogs, mockCategories, new Set());

    assert.strictEqual(sampleLegacyBlogs[0].title, blogCopy.title);
    assert.strictEqual(sampleLegacyBlogs[0].content, blogCopy.content);
    assert.deepStrictEqual(sampleLegacyBlogs[0].tags, blogCopy.tags);
    assert.strictEqual(sampleLegacyBlogs[0]._id, blogCopy._id);
  });
});
