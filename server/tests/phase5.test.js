// server/tests/phase5.test.js

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";

const { describe, it } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const app = require("../index");

const Article = require("../models/Article");
const ArticleRevision = require("../models/ArticleRevision");
const User = require("../models/User");
const Category = require("../models/Category");
const { ARTICLE_STATUSES } = require("../domain/articleStatus");
const { sanitizeHtml } = require("../utils/htmlSanitizer");

const CONTRIBUTOR_ID = "507f1f77bcf86cd799439011";
const CAT_ID = "507f1f77bcf86cd799439012";

describe("Phase 5 — Public Reference Experience & Article Publishing Surface Tests", () => {
  // ------------------------------------------------------------------
  // 1. HTML Sanitization Security (Part 39)
  // ------------------------------------------------------------------
  describe("Public Content HTML Sanitization & Security (Part 39 & 40)", () => {
    it("strips script tags and executable contents", () => {
      const dirty = '<p>Normal text</p><script>alert("XSS-INJECTION");</script><p>More text</p>';
      const clean = sanitizeHtml(dirty);
      assert.strictEqual(clean.includes("<script>"), false);
      assert.strictEqual(clean.includes("alert("), false);
      assert.strictEqual(clean.includes("Normal text"), true);
      assert.strictEqual(clean.includes("More text"), true);
    });

    it("strips inline on* event handlers (onerror, onload, onclick)", () => {
      const dirty = '<img src="valid.jpg" onerror="alert(1)" onload="evil()" /><button onclick="doBad()">Click</button>';
      const clean = sanitizeHtml(dirty);
      assert.strictEqual(clean.includes("onerror"), false);
      assert.strictEqual(clean.includes("onload"), false);
      assert.strictEqual(clean.includes("onclick"), false);
    });

    it("removes javascript: protocol URIs from href and src", () => {
      const dirty = '<a href="javascript:alert(document.cookie)">Malicious Link</a><img src="javascript:evil()" />';
      const clean = sanitizeHtml(dirty);
      assert.strictEqual(clean.includes("javascript:"), false);
      assert.strictEqual(clean.includes("href=\"#\""), true);
    });

    it("strips dangerous execution tags (iframe, object, embed)", () => {
      const dirty = '<div><h3>Heading</h3><iframe src="//evil.com"></iframe><embed src="flash.swf"></embed></div>';
      const clean = sanitizeHtml(dirty);
      assert.strictEqual(clean.includes("iframe"), false);
      assert.strictEqual(clean.includes("embed"), false);
      assert.strictEqual(clean.includes("Heading"), true);
    });

    it("ensures links receive target='_blank' and rel='noopener noreferrer'", () => {
      const dirty = '<a href="https://example.com/source">External Source</a>';
      const clean = sanitizeHtml(dirty);
      assert.strictEqual(clean.includes('target="_blank"'), true);
      assert.strictEqual(clean.includes('rel="noopener noreferrer"'), true);
    });
  });

  // ------------------------------------------------------------------
  // 2. Public Article API (Part 2)
  // ------------------------------------------------------------------
  describe("Public Article Reader API (Part 2)", () => {
    it("published article is accessible via slug and returns published revision (200)", async () => {
      const mockPublishedArticle = {
        _id: "art-pub-1",
        slug: "baltit-fort-guide",
        status: ARTICLE_STATUSES.PUBLISHED,
        categoryId: { _id: CAT_ID, name: "Places", slug: "places", key: "places" },
        contributorId: {
          _id: CONTRIBUTOR_ID,
          name: "Hassan Ali",
          avatar: "avatar.jpg",
          bio: "Regional historian",
          location: "Karimabad"
        },
        publishedRevisionId: {
          _id: "rev-pub-1",
          revisionNumber: 2,
          title: "Baltit Fort Historical Guide",
          summary: "Architectural history of the ancient fort of Hunza.",
          contentHTML: "<h2>Origins</h2><p>Constructed over 700 years ago.</p>",
          sources: [
            { type: "web", title: "Aga Khan Trust", url: "https://example.com/akct" },
            { type: "oral", personName: "Sher Ali", role: "Elder", location: "Hunza" }
          ],
          createdAt: new Date("2026-09-01")
        },
        publishedAt: new Date("2026-09-01"),
        lastPublicUpdateAt: new Date("2026-09-10"),
        verificationState: "VERIFIED"
      };

      const originalFindOne = Article.findOne;
      const originalFind = Article.find;

      Article.findOne = () => ({
        populate: () => ({
          populate: () => ({
            populate: async () => mockPublishedArticle
          })
        })
      });

      // Related articles query mock
      Article.find = () => ({
        sort: () => ({
          limit: () => ({
            populate: () => ({
              populate: () => ({
                populate: async () => []
              })
            })
          })
        })
      });

      const res = await request(app).get("/api/public/articles/baltit-fort-guide");

      Article.findOne = originalFindOne;
      Article.find = originalFind;

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.article.slug, "baltit-fort-guide");
      assert.strictEqual(res.body.article.revision.title, "Baltit Fort Historical Guide");
      assert.strictEqual(res.body.article.hasOralSources, true);
      assert.strictEqual(res.body.article.revision.sources.length, 2);

      // Verify internal moderation data is completely absent
      assert.strictEqual(res.body.article.moderatorId, undefined);
      assert.strictEqual(res.body.article.slaDeadline, undefined);
      assert.strictEqual(res.body.article.internalNotes, undefined);
      assert.strictEqual(res.body.article.contributor.email, undefined);
    });

    it("DRAFT article returns 404 on public route", async () => {
      const originalFindOne = Article.findOne;
      Article.findOne = () => ({
        populate: () => ({
          populate: () => ({
            populate: async () => null // Filter excludes non-published
          })
        })
      });

      const res = await request(app).get("/api/public/articles/draft-slug");

      Article.findOne = originalFindOne;
      assert.strictEqual(res.status, 404);
      assert.strictEqual(res.body.error, "Published reference article not found.");
    });

    it("SUBMITTED article returns 404 on public route", async () => {
      const originalFindOne = Article.findOne;
      Article.findOne = () => ({
        populate: () => ({
          populate: () => ({
            populate: async () => null
          })
        })
      });

      const res = await request(app).get("/api/public/articles/submitted-slug");

      Article.findOne = originalFindOne;
      assert.strictEqual(res.status, 404);
    });

    it("REJECTED article returns 404 on public route", async () => {
      const originalFindOne = Article.findOne;
      Article.findOne = () => ({
        populate: () => ({
          populate: () => ({
            populate: async () => null
          })
        })
      });

      const res = await request(app).get("/api/public/articles/rejected-slug");

      Article.findOne = originalFindOne;
      assert.strictEqual(res.status, 404);
    });
  });

  // ------------------------------------------------------------------
  // 3. Category Archive & Listing (Part 3 & 10)
  // ------------------------------------------------------------------
  describe("Category Archive & Article Listing API (Part 3 & 10)", () => {
    it("returns paginated list of published articles only", async () => {
      const originalFind = Article.find;
      const originalCount = Article.countDocuments;

      Article.find = () => ({
        sort: () => ({
          skip: () => ({
            limit: () => ({
              populate: () => ({
                populate: () => ({
                  populate: async () => [
                    {
                      _id: "art-1",
                      slug: "shina-dialectology",
                      status: ARTICLE_STATUSES.PUBLISHED,
                      categoryId: { name: "Languages", slug: "languages" },
                      contributorId: { name: "Ali Madad" },
                      publishedRevisionId: {
                        title: "Shina Dialectology",
                        summary: "Overview of Shina dialect clusters.",
                        sources: [{ type: "web" }]
                      }
                    }
                  ]
                })
              })
            })
          })
        })
      });
      Article.countDocuments = async () => 1;

      const res = await request(app).get("/api/public/articles?page=1&pageSize=10");

      Article.find = originalFind;
      Article.countDocuments = originalCount;

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.articles.length, 1);
      assert.strictEqual(res.body.articles[0].slug, "shina-dialectology");
      assert.strictEqual(res.body.pagination.total, 1);
      // Ensure huge HTML body is not in list response
      assert.strictEqual(res.body.articles[0].contentHTML, undefined);
    });

    it("filters properly by category slug", async () => {
      const originalCatFind = Category.findOne;
      const originalArtFind = Article.find;
      const originalCount = Article.countDocuments;

      Category.findOne = async () => ({ _id: CAT_ID, slug: "places", name: "Places" });

      Article.find = (query) => {
        assert.strictEqual(query.status, ARTICLE_STATUSES.PUBLISHED);
        assert.strictEqual(query.categoryId, CAT_ID);
        return {
          sort: () => ({
            skip: () => ({
              limit: () => ({
                populate: () => ({
                  populate: () => ({
                    populate: async () => []
                  })
                })
              })
            })
          })
        };
      };
      Article.countDocuments = async () => 0;

      const res = await request(app).get("/api/public/articles?category=places");

      Category.findOne = originalCatFind;
      Article.find = originalArtFind;
      Article.countDocuments = originalCount;

      assert.strictEqual(res.status, 200);
      assert.ok(Array.isArray(res.body.articles));
    });
  });

  // ------------------------------------------------------------------
  // 4. Public Search API (Part 7, 8, 37)
  // ------------------------------------------------------------------
  describe("Public Reference Search API (Part 7, 8, 37)", () => {
    it("searches published articles and excludes draft/private content", async () => {
      const originalRevFind = ArticleRevision.find;
      const originalArtFind = Article.find;
      const originalCount = Article.countDocuments;

      ArticleRevision.find = () => ({
        select: async () => [{ _id: "rev-match-1" }]
      });

      Article.find = (query) => {
        // Must strictly constrain to PUBLISHED
        assert.strictEqual(query.status, ARTICLE_STATUSES.PUBLISHED);
        return {
          sort: () => ({
            skip: () => ({
              limit: () => ({
                populate: () => ({
                  populate: () => ({
                    populate: async () => [
                      {
                        _id: "art-search-1",
                        slug: "hunza-water-channels",
                        publishedRevisionId: {
                          title: "Hunza Water Channels",
                          summary: "Irrigation channels built across mountain cliffs.",
                          sources: []
                        }
                      }
                    ]
                  })
                })
              })
            })
          })
        };
      };
      Article.countDocuments = async () => 1;

      const res = await request(app).get("/api/public/search?q=Hunza");

      ArticleRevision.find = originalRevFind;
      Article.find = originalArtFind;
      Article.countDocuments = originalCount;

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.query, "Hunza");
      assert.strictEqual(res.body.results.length, 1);
      assert.strictEqual(res.body.results[0].slug, "hunza-water-channels");
    });

    it("returns empty result set cleanly when query is blank", async () => {
      const res = await request(app).get("/api/public/search?q=");
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.results.length, 0);
      assert.strictEqual(res.body.pagination.total, 0);
    });
  });

  // ------------------------------------------------------------------
  // 5. Contributor Public Profile (Part 16 & 38)
  // ------------------------------------------------------------------
  describe("Contributor Public Profile API (Part 16 & 38)", () => {
    it("returns only safe public fields and excludes private information", async () => {
      const mockUser = {
        _id: CONTRIBUTOR_ID,
        name: "Rashid Minhas",
        avatar: "avatar.jpg",
        bio: "Ethnobotany researcher",
        location: "Skardu",
        createdAt: new Date("2026-01-15")
      };

      const originalUserFind = User.findById;
      const originalArtFind = Article.find;
      const originalCount = Article.countDocuments;

      User.findById = () => ({
        select: async () => mockUser
      });

      Article.find = (query) => {
        assert.strictEqual(query.status, ARTICLE_STATUSES.PUBLISHED);
        return {
          sort: () => ({
            populate: () => ({
              populate: async () => [
                {
                  _id: "art-c-1",
                  slug: "medicinal-herbs-deosai",
                  publishedRevisionId: {
                    title: "Medicinal Herbs of Deosai",
                    summary: "Wild flora taxonomy in the Deosai plateau.",
                    sources: []
                  }
                }
              ]
            })
          })
        };
      };
      Article.countDocuments = async () => 1;

      const res = await request(app).get(`/api/public/contributors/${CONTRIBUTOR_ID}`);

      User.findById = originalUserFind;
      Article.find = originalArtFind;
      Article.countDocuments = originalCount;

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.contributor.name, "Rashid Minhas");
      assert.strictEqual(res.body.publishedCount, 1);
      assert.strictEqual(res.body.articles.length, 1);

      // Verify privacy protection: email, password, role, trustStats must NEVER be exposed
      assert.strictEqual(res.body.contributor.email, undefined);
      assert.strictEqual(res.body.contributor.password, undefined);
      assert.strictEqual(res.body.contributor.role, undefined);
      assert.strictEqual(res.body.contributor.trustStats, undefined);
      assert.strictEqual(res.body.contributor.isBlocked, undefined);
    });

    it("returns 404 when contributor is not found", async () => {
      const originalUserFind = User.findById;
      const originalUserFindOne = User.findOne;
      User.findById = () => ({ select: async () => null });
      User.findOne = () => ({ select: async () => null });

      const res = await request(app).get("/api/public/contributors/507f1f77bcf86cd799439999");
      User.findById = originalUserFind;
      User.findOne = originalUserFindOne;

      assert.strictEqual(res.status, 404);
    });
  });

  // ------------------------------------------------------------------
  // 6. Sitemap & Robots.txt (Part 30 & 31)
  // ------------------------------------------------------------------
  describe("Sitemap & Crawler Controls (Part 30 & 31)", () => {
    it("generates XML sitemap containing only published articles and categories", async () => {
      const originalArtFind = Article.find;
      const originalCatFind = Category.find;

      Article.find = (query) => {
        assert.strictEqual(query.status, ARTICLE_STATUSES.PUBLISHED);
        return {
          select: async () => [
            { slug: "baltit-fort-guide", publishedAt: new Date("2026-09-01") }
          ]
        };
      };

      Category.find = () => ({
        select: async () => [{ slug: "places" }]
      });

      const res = await request(app).get("/api/public/sitemap.xml");

      Article.find = originalArtFind;
      Category.find = originalCatFind;

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers["content-type"].includes("xml"), true);
      assert.ok(res.text.includes("<loc>https://www.8bloggen.com/</loc>"));
      assert.ok(res.text.includes("/category/places"));
      assert.ok(res.text.includes("/articles/baltit-fort-guide"));
    });

    it("serves robots.txt with proper allow/disallow directives", async () => {
      const res = await request(app).get("/api/public/robots.txt");
      assert.strictEqual(res.status, 200);
      assert.ok(res.text.includes("Disallow: /workspace/"));
      assert.ok(res.text.includes("Disallow: /internal/"));
      assert.ok(res.text.includes("Disallow: /admin/"));
      assert.ok(res.text.includes("Allow: /articles/"));
      assert.ok(res.text.includes("Allow: /category/"));
    });
  });
});
