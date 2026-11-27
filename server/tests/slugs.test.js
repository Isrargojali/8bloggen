// server/tests/slugs.test.js

process.env.NODE_ENV = "test";

const { describe, it } = require("node:test");
const assert = require("node:assert");
const { normalizeSlug, generateUniqueSlug } = require("../services/slugService");

describe("Slug Normalization & Collision Handling Tests", () => {
  it("normal title produces expected clean URL-safe slug", () => {
    const slug = normalizeSlug("The 1947 Gilgit Rebellion");
    assert.strictEqual(slug, "the-1947-gilgit-rebellion");
  });

  it("normalizes punctuation, special accents, and excessive whitespace", () => {
    const title = "  K2: The Savage Mountain! & Its History (1856–2026)...  ";
    const slug = normalizeSlug(title);
    assert.strictEqual(slug, "k2-the-savage-mountain-its-history-1856-2026");
  });

  it("handles non-conflicting slug when not taken in database", async () => {
    const existsFn = async () => false; // Never exists
    const slug = await generateUniqueSlug("Altit Fort", existsFn);
    assert.strictEqual(slug, "altit-fort");
  });

  it("generates deterministic collision slug when base slug is already taken", async () => {
    const takenSlugs = new Set(["baltit-fort", "baltit-fort-2"]);
    const existsFn = async (candidate) => takenSlugs.has(candidate);

    const slug = await generateUniqueSlug("Baltit Fort", existsFn);
    assert.strictEqual(slug, "baltit-fort-3");
  });
});
