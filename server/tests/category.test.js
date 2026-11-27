// server/tests/category.test.js

process.env.NODE_ENV = "test";

const { describe, it } = require("node:test");
const assert = require("node:assert");
const Category = require("../models/Category");
const { CONTROLLED_CATEGORIES, CONTROLLED_CATEGORY_KEYS } = require("../domain/categoryKeys");

describe("Category Taxonomy & Model Tests", () => {
  it("defines exactly the six controlled categories for Gilgit-Baltistan", () => {
    assert.strictEqual(CONTROLLED_CATEGORIES.length, 6);
    assert.deepStrictEqual(CONTROLLED_CATEGORY_KEYS, [
      "history",
      "places",
      "culture",
      "languages",
      "food",
      "people-data"
    ]);

    const expectedNames = [
      "History & Timeline",
      "Places",
      "Culture & Traditions",
      "Languages",
      "Food & Cuisine",
      "People & Data"
    ];
    const actualNames = CONTROLLED_CATEGORIES.map(c => c.name);
    assert.deepStrictEqual(actualNames, expectedNames);

    const expectedSlugs = [
      "history-timeline",
      "places",
      "culture-traditions",
      "languages",
      "food-cuisine",
      "people-data"
    ];
    const actualSlugs = CONTROLLED_CATEGORIES.map(c => c.slug);
    assert.deepStrictEqual(actualSlugs, expectedSlugs);
  });

  it("strictly rejects generic legacy blog categories (technology, business, etc.)", () => {
    const forbiddenCategories = [
      "technology",
      "business",
      "lifestyle",
      "health",
      "science",
      "entertainment"
    ];

    for (const forbidden of forbiddenCategories) {
      assert.strictEqual(CONTROLLED_CATEGORY_KEYS.includes(forbidden), false);
      const cat = new Category({
        key: forbidden,
        name: forbidden.charAt(0).toUpperCase() + forbidden.slice(1),
        slug: forbidden,
        displayOrder: 99
      });
      const err = cat.validateSync();
      assert.ok(err, `Category '${forbidden}' must be rejected by Category schema`);
      assert.ok(err.errors.key);
    }
  });

  it("frontend category taxonomy matches backend taxonomy exactly", async () => {
    const clientTaxonomy = await import("../../client/src/constants/taxonomy.js");
    assert.ok(clientTaxonomy.CONTROLLED_TAXONOMY);
    assert.strictEqual(clientTaxonomy.CONTROLLED_TAXONOMY.length, 6);

    for (let i = 0; i < 6; i++) {
      const backendCat = CONTROLLED_CATEGORIES[i];
      const frontendCat = clientTaxonomy.CONTROLLED_TAXONOMY[i];
      assert.strictEqual(frontendCat.key, backendCat.key);
      assert.strictEqual(frontendCat.name, backendCat.name);
      assert.strictEqual(frontendCat.slug, backendCat.slug);
    }
  });

  it("seedCategories script defaults to idempotent dry-run", async () => {
    const { seedCategories } = require("../../scripts/seedCategories");
    const report = await seedCategories({ execute: false });
    assert.strictEqual(report.mode, "DRY_RUN");
    assert.strictEqual(report.executed, false);
    assert.strictEqual(report.totalControlled, 6);
    assert.strictEqual(report.toUpsert.length, 6);
  });

  it("seedCategories aborts in production if --confirm-production is absent", async () => {
    const { seedCategories } = require("../../scripts/seedCategories");
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      await assert.rejects(
        async () => {
          await seedCategories({ execute: true, confirmProduction: false });
        },
        /ABORTED: Cannot seed in production without explicit confirmation flag/
      );
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });

  it("valid category document passes schema validation", () => {
    const validCategory = new Category({
      key: "history",
      name: "History & Timeline",
      slug: "history-timeline",
      description: "Historical documentation",
      displayOrder: 1,
      seo: {
        metaTitle: "History Title",
        metaDescription: "History Meta Description"
      }
    });

    const validationError = validCategory.validateSync();
    assert.strictEqual(validationError, undefined);
  });

  it("arbitrary category #7 is rejected by key enum constraint", () => {
    const invalidCategory = new Category({
      key: "random-uncontrolled-topic",
      name: "Random Category",
      slug: "random-category",
      displayOrder: 7
    });

    const validationError = invalidCategory.validateSync();
    assert.ok(validationError);
    assert.ok(validationError.errors.key);
    assert.ok(validationError.errors.key.message.includes("not one of the six controlled"));
  });

  it("category requires key, name, and slug", () => {
    const emptyCategory = new Category({});
    const validationError = emptyCategory.validateSync();
    assert.ok(validationError);
    assert.ok(validationError.errors.key);
    assert.ok(validationError.errors.name);
    assert.ok(validationError.errors.slug);
  });
});
