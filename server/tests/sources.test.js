// server/tests/sources.test.js

process.env.NODE_ENV = "test";

const { describe, it } = require("node:test");
const assert = require("node:assert");
const { validateArticleSources } = require("../services/sourceValidationService");
const { SOURCE_TYPES } = require("../domain/sourceTypes");

describe("Versioned Sources Domain Validation Tests", () => {
  it("valid 2 web sources pass submission validation", () => {
    const sources = [
      {
        sourceId: "src-1",
        type: SOURCE_TYPES.WEB,
        title: "Karakoram Highway Archeological Survey",
        url: "https://example.org/archeology/kkh-survey",
        publisher: "Historical Journal"
      },
      {
        sourceId: "src-2",
        type: SOURCE_TYPES.WEB,
        title: "Baltit Fort Architectural Restoration Report",
        url: "https://heritage.example.org/reports/baltit-fort",
        publisher: "Heritage Trust"
      }
    ];

    const result = validateArticleSources(sources, { requireMinimum: true, minCount: 2 });
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.errors.length, 0);
  });

  it("fewer than 2 sources fail submission validation when requireMinimum=true", () => {
    const singleSource = [
      {
        sourceId: "src-1",
        type: SOURCE_TYPES.WEB,
        title: "Sole Source",
        url: "https://example.org/single-article"
      }
    ];

    const result = validateArticleSources(singleSource, { requireMinimum: true, minCount: 2 });
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some((e) => e.code === "MINIMUM_SOURCES_NOT_MET"));
  });

  it("duplicate web URLs are detected and rejected", () => {
    const duplicateSources = [
      {
        sourceId: "src-1",
        type: SOURCE_TYPES.WEB,
        title: "Source One",
        url: "https://example.org/history/post?ref=1"
      },
      {
        sourceId: "src-2",
        type: SOURCE_TYPES.WEB,
        title: "Source Two (Duplicate URL)",
        url: "https://example.org/history/post?ref=1" // Identical
      }
    ];

    const result = validateArticleSources(duplicateSources);
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some((e) => e.code === "DUPLICATE_SOURCE_URL"));
  });

  it("invalid web URL format or missing protocol is rejected", () => {
    const badUrlSources = [
      {
        sourceId: "src-1",
        type: SOURCE_TYPES.WEB,
        title: "Bad Protocol Source",
        url: "ftp://files.example.org/doc.pdf"
      },
      {
        sourceId: "src-2",
        type: SOURCE_TYPES.WEB,
        title: "Malformed URL Source",
        url: "not-a-valid-url"
      }
    ];

    const result = validateArticleSources(badUrlSources);
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some((e) => e.code === "SOURCE_URL_INVALID_PROTOCOL"));
    assert.ok(result.errors.some((e) => e.code === "SOURCE_URL_INVALID"));
  });

  it("oral source missing personName fails validation", () => {
    const invalidOral = [
      {
        sourceId: "oral-1",
        type: SOURCE_TYPES.ORAL,
        personName: "", // Missing
        role: "Village Head / Elder",
        location: "Aliabad, Hunza"
      }
    ];

    const result = validateArticleSources(invalidOral);
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some((e) => e.code === "ORAL_PERSON_NAME_REQUIRED"));
  });

  it("oral source missing role fails validation", () => {
    const invalidOral = [
      {
        sourceId: "oral-1",
        type: SOURCE_TYPES.ORAL,
        personName: "Ustad Ghulam",
        role: "", // Missing
        location: "Skardu"
      }
    ];

    const result = validateArticleSources(invalidOral);
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some((e) => e.code === "ORAL_ROLE_REQUIRED"));
  });
});
