// server/tests/technicalSeo.test.js

const test = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const express = require("express");

const {
  escapeHtml,
  sanitizeText,
  truncateDescription,
  safeJsonLdString,
  buildCanonicalUrl,
  buildArticleSeo,
  buildCategorySeo,
  buildOrganizationSeo,
  buildContributorSeo,
  buildHomepageSeo,
  renderMetaTags,
  injectMetaIntoHtml
} = require("../utils/seoMeta");

const publicRoutes = require("../routes/public");

// Setup lightweight test app mounting publicRoutes
const app = express();
app.use(express.json());
app.use("/api/public", publicRoutes);

test("Phase 10.12 — Technical SEO, Crawlability & Social Metadata Hardening Suite", async (t) => {

  // ---------------------------------------------------------------------------
  // 1. Canonical URL Generation & Domain Consistency (Steps 4, 5, 6)
  // ---------------------------------------------------------------------------
  await t.test("1. Canonical URL Generation & Domain Consistency", async (t1) => {
    await t1.test("generates normalized canonical URL with single trailing slash only for homepage", () => {
      const home = buildCanonicalUrl("/", "https://www.8bloggen.com/");
      assert.strictEqual(home, "https://www.8bloggen.com/");

      const article = buildCanonicalUrl("/articles/deosai-plains", "https://www.8bloggen.com");
      assert.strictEqual(article, "https://www.8bloggen.com/articles/deosai-plains");

      const category = buildCanonicalUrl("/category/geography-places", "https://www.8bloggen.com");
      assert.strictEqual(category, "https://www.8bloggen.com/category/geography-places");
    });

    await t1.test("handles leading/trailing slashes cleanly without double slashes or undefined", () => {
      const url = buildCanonicalUrl("articles/history-gilgit/", "https://www.8bloggen.com/");
      assert.strictEqual(url, "https://www.8bloggen.com/articles/history-gilgit/");
      assert.ok(!url.includes("//articles"));
      assert.ok(!url.includes("undefined"));
    });
  });

  // ---------------------------------------------------------------------------
  // 2. Titles, Meta Descriptions & Truncation (Steps 7, 8)
  // ---------------------------------------------------------------------------
  await t.test("2. Title and Description Sanitization & Truncation", async (t2) => {
    await t2.test("strips HTML tags from descriptions and normalizes whitespace", () => {
      const dirty = "<p>This is a <strong>verified</strong> article about &nbsp; Gilgit.<br>Read more.</p>";
      const clean = sanitizeText(dirty);
      assert.strictEqual(clean, "This is a verified article about &nbsp; Gilgit. Read more.");
    });

    await t2.test("truncates long descriptions without breaking words and adds ellipsis", () => {
      const longText = "The Karakoram Highway is one of the highest paved roads in the world, connecting Gilgit-Baltistan with Xinjiang China through the Khunjerab Pass at an elevation of 4,693 meters.";
      const truncated = truncateDescription(longText, 60);
      assert.ok(truncated.length <= 65);
      assert.ok(truncated.endsWith("..."));
    });

    await t2.test("falls back to default description when text is empty", () => {
      const emptyDesc = truncateDescription("");
      assert.ok(emptyDesc.includes("Gilgit-Baltistan"));
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Metadata Security & Stored XSS Neutralization (Steps 18, 61)
  // ---------------------------------------------------------------------------
  await t.test("3. Metadata Security & Stored XSS Neutralization", async (t3) => {
    const maliciousPayload = '"><script>alert("XSS")</script><img src=x onerror=alert(1)>';

    await t3.test("HTML escape utility neutralizes script tags, double quotes, and event handlers", () => {
      const escaped = escapeHtml(maliciousPayload);
      assert.ok(!escaped.includes("<script>"));
      assert.ok(!escaped.includes('">'));
      assert.ok(escaped.includes("&lt;script&gt;"));
      assert.ok(escaped.includes("&quot;"));
    });

    await t3.test("renderMetaTags escapes title, meta content, and canonical href attributes", () => {
      const seoData = {
        title: `Malicious ${maliciousPayload}`,
        description: `Attack ${maliciousPayload}`,
        canonicalUrl: `https://www.8bloggen.com/articles/${maliciousPayload}`,
        ogType: "article"
      };

      const html = renderMetaTags(seoData);
      assert.ok(!html.includes("<script>alert"));
      assert.ok(!html.includes('content=""><script>'));
      assert.ok(html.includes("&lt;script&gt;"));
    });

    await t3.test("safeJsonLdString strictly escapes '<' as '\\u003c' preventing script tag closure", () => {
      const dangerousObj = {
        headline: "</script><script>alert('Breakout!')</script>",
        description: "Testing breakout"
      };

      const serialized = safeJsonLdString(dangerousObj);
      assert.ok(!serialized.includes("</script>"));
      assert.ok(serialized.includes("\\u003c/script>"));
    });
  });

  // ---------------------------------------------------------------------------
  // 4. Structured Data Integrity: Person vs Organization Byline (Steps 19, 20, 23, 27, 28)
  // ---------------------------------------------------------------------------
  await t.test("4. Structured Data: Person vs Organization Byline", async (t4) => {
    await t4.test("uses Person author schema for contributor-authored article", () => {
      const mockArticle = {
        slug: "balti-language-grammar",
        publicBylineType: "contributor",
        contributorId: {
          _id: "60d5ec49f1b2c8b1f8e4e1a1",
          name: "Dr. Ali Balti",
          slug: "dr-ali-balti"
        },
        publishedRevisionId: {
          title: "Balti Language Grammar and Dialects",
          summary: "Comprehensive guide to Balti language phonetics and grammatical structures."
        },
        publishedAt: new Date("2025-01-15")
      };

      const seo = buildArticleSeo(mockArticle);
      const articleGraph = seo.jsonLd["@graph"].find((item) => item["@type"] === "Article");
      assert.strictEqual(articleGraph.author["@type"], "Person");
      assert.strictEqual(articleGraph.author.name, "Dr. Ali Balti");
      assert.ok(articleGraph.author.url.includes("/contributors/dr-ali-balti"));
    });

    await t4.test("uses Organization author schema for organization-authored article", () => {
      const mockArticle = {
        slug: "conservation-in-khunjerab",
        publicBylineType: "organization",
        organizationId: {
          _id: "60d5ec49f1b2c8b1f8e4e1a2",
          name: "Karakoram Wildlife Foundation",
          slug: "karakoram-wildlife-foundation"
        },
        publishedRevisionId: {
          title: "Snow Leopard Conservation in Khunjerab",
          summary: "Protected species monitoring and high-altitude conservation efforts."
        },
        publishedAt: new Date("2025-02-10")
      };

      const seo = buildArticleSeo(mockArticle);
      const articleGraph = seo.jsonLd["@graph"].find((item) => item["@type"] === "Article");
      assert.strictEqual(articleGraph.author["@type"], "Organization");
      assert.strictEqual(articleGraph.author.name, "Karakoram Wildlife Foundation");
      assert.ok(articleGraph.author.url.includes("/organizations/karakoram-wildlife-foundation"));
    });

    await t4.test("generates 3-step BreadcrumbList for Article (Home -> Category -> Article)", () => {
      const mockArticle = {
        slug: "shina-proverbs",
        categoryId: { name: "Languages & Dialects", slug: "languages-dialects" },
        publishedRevisionId: { title: "Oral Proverbs of the Gilgit Valley" }
      };

      const seo = buildArticleSeo(mockArticle);
      const breadcrumb = seo.jsonLd["@graph"].find((item) => item["@type"] === "BreadcrumbList");
      assert.strictEqual(breadcrumb.itemListElement.length, 3);
      assert.strictEqual(breadcrumb.itemListElement[0].name, "Reference Home");
      assert.strictEqual(breadcrumb.itemListElement[1].name, "Languages & Dialects");
      assert.strictEqual(breadcrumb.itemListElement[2].name, "Oral Proverbs of the Gilgit Valley");
    });
  });

  // ---------------------------------------------------------------------------
  // 5. OpenGraph & Twitter/X Metadata (Steps 9, 10, 11)
  // ---------------------------------------------------------------------------
  await t.test("5. OpenGraph and Twitter/X Card Generation", async (t5) => {
    await t5.test("generates summary_large_image card when article has high-res cover image", () => {
      const mockArticle = {
        slug: "attabad-lake-formation",
        coverImage: {
          url: "https://www.8bloggen.com/uploads/attabad.webp",
          variants: { og: { url: "https://www.8bloggen.com/uploads/attabad-og.webp" } },
          altText: "Attabad Lake in Hunza Valley"
        },
        publishedRevisionId: { title: "Geological Formation of Attabad Lake" }
      };

      const seo = buildArticleSeo(mockArticle);
      const tags = renderMetaTags(seo);

      assert.ok(tags.includes('<meta name="twitter:card" content="summary_large_image">'));
      assert.ok(tags.includes('property="og:image" content="https://www.8bloggen.com/uploads/attabad-og.webp"'));
      assert.ok(tags.includes('property="og:image:width" content="1200"'));
      assert.ok(tags.includes('property="og:image:height" content="630"'));
      assert.ok(tags.includes('property="og:image:alt" content="Attabad Lake in Hunza Valley"'));
    });

    await t5.test("generates summary card when page has no custom image", () => {
      const mockArticle = {
        slug: "text-only-history",
        publishedRevisionId: { title: "Historical Archives" }
      };

      const seo = buildArticleSeo(mockArticle);
      const tags = renderMetaTags(seo);

      assert.ok(tags.includes('<meta name="twitter:card" content="summary">'));
    });
  });

  // ---------------------------------------------------------------------------
  // 6. Homepage Schema & SearchAction (Steps 25, 26)
  // ---------------------------------------------------------------------------
  await t.test("6. Homepage Schema with SearchAction", async (t6) => {
    await t6.test("outputs WebSite schema with predictable SearchAction query template", () => {
      const homeSeo = buildHomepageSeo("https://www.8bloggen.com");
      const website = homeSeo.jsonLd["@graph"].find((item) => item["@type"] === "WebSite");

      assert.ok(website);
      assert.strictEqual(website.url, "https://www.8bloggen.com/");
      assert.strictEqual(website.potentialAction["@type"], "SearchAction");
      assert.strictEqual(website.potentialAction.target, "https://www.8bloggen.com/search?q={search_term_string}");
      assert.strictEqual(website.potentialAction["query-input"], "required name=search_term_string");
    });
  });

  // ---------------------------------------------------------------------------
  // 7. Robots.txt Crawler Boundary & Search Disallow (Steps 37, 38)
  // ---------------------------------------------------------------------------
  await t.test("7. Robots.txt Crawler Boundaries", async (t7) => {
    await t7.test("allows public content and strictly disallows search, workspace, internal, admin, and api", async () => {
      const res = await request(app).get("/api/public/robots.txt");
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers["content-type"].includes("text/plain"), true);

      assert.ok(res.text.includes("Allow: /"));
      assert.ok(res.text.includes("Allow: /articles/"));
      assert.ok(res.text.includes("Allow: /category/"));
      assert.ok(res.text.includes("Allow: /organizations/"));
      assert.ok(res.text.includes("Allow: /contributors/"));

      // Search must be disallowed to prevent infinite query crawling
      assert.ok(res.text.includes("Disallow: /search"));

      // Private routes must be disallowed
      assert.ok(res.text.includes("Disallow: /workspace/"));
      assert.ok(res.text.includes("Disallow: /internal/"));
      assert.ok(res.text.includes("Disallow: /admin/"));
      assert.ok(res.text.includes("Disallow: /api/"));

      // Sitemap declaration
      assert.ok(res.text.includes("Sitemap: https://www.8bloggen.com/sitemap.xml"));
    });
  });

  // ---------------------------------------------------------------------------
  // 8. Dynamic Sitemap.xml Verification (Steps 31, 32, 33, 34, 36)
  // ---------------------------------------------------------------------------
  await t.test("8. Dynamic Sitemap.xml Structure & Escaping", async (t8) => {
    await t8.test("sitemap returns valid XML with proper urlset declaration and escapes special characters", async () => {
      const res = await request(app).get("/api/public/sitemap.xml");
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers["content-type"].includes("xml"), true);

      assert.ok(res.text.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
      assert.ok(res.text.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
      assert.ok(res.text.includes("</urlset>"));

      // Homepage entry
      assert.ok(res.text.includes("<loc>https://www.8bloggen.com/</loc>"));

      // Excludes private routes
      assert.ok(!res.text.includes("/workspace/"));
      assert.ok(!res.text.includes("/internal/"));
      assert.ok(!res.text.includes("/admin/"));
      assert.ok(!res.text.includes("/search"));
    });
  });

  // ---------------------------------------------------------------------------
  // 9. API Metadata Endpoint (GET /api/public/meta) (Steps 60, 61, 62)
  // ---------------------------------------------------------------------------
  await t.test("9. Public Metadata Resolver Endpoint", async (t9) => {
    await t9.test("GET /api/public/meta returns homepage metadata when path is '/'", async () => {
      const res = await request(app).get("/api/public/meta?path=/");
      assert.strictEqual(res.status, 200);
      assert.ok(res.body.seo);
      assert.strictEqual(res.body.seo.title, "8bloggen | Gilgit-Baltistan Reference");
      assert.ok(res.body.metaTagsHtml.includes("<title>8bloggen | Gilgit-Baltistan Reference</title>"));
    });

    await t9.test("GET /api/public/meta returns 404 with noindex for non-existent article", async () => {
      const res = await request(app).get("/api/public/meta?path=/articles/non-existent-article-xyz");
      assert.strictEqual(res.status, 404);
      assert.strictEqual(res.body.seo.noindex, true);
      assert.ok(res.body.metaTagsHtml.includes('content="noindex, nofollow"'));
    });
  });

  // ---------------------------------------------------------------------------
  // 10. HTML Meta Injection Utility (Steps 16, 17, 18)
  // ---------------------------------------------------------------------------
  await t.test("10. HTML Head Injection Utility", async (t10) => {
    await t10.test("injects metadata into HTML template before </head> and replaces title", () => {
      const template = `<!doctype html><html><head><meta charset="utf-8"><title>Old Title</title></head><body><div id="root"></div></body></html>`;
      const seo = {
        title: "Baltit Fort Reference | 8bloggen",
        description: "Historical dossier on Baltit Fort in Karimabad, Hunza.",
        canonicalUrl: "https://www.8bloggen.com/articles/baltit-fort",
        ogType: "article"
      };

      const result = injectMetaIntoHtml(template, seo);
      assert.ok(!result.includes("<title>Old Title</title>"));
      assert.ok(result.includes("<title>Baltit Fort Reference | 8bloggen</title>"));
      assert.ok(result.includes('property="og:type" content="article"'));
      assert.ok(result.includes('href="https://www.8bloggen.com/articles/baltit-fort"'));
      assert.ok(result.includes('</head>'));
    });
  });
});
