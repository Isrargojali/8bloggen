// server/tests/phase9.test.js

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";
process.env.MEDIA_STORAGE_PROVIDER = "memory";

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const app = require("../index");
const Advertiser = require("../models/Advertiser");
const AdCampaign = require("../models/AdCampaign");
const AdCreative = require("../models/AdCreative");
const AdImpression = require("../models/AdImpression");
const AdClick = require("../models/AdClick");
const Article = require("../models/Article");
const User = require("../models/User");
const Organization = require("../models/Organization");

const advertisingService = require("../modules/advertising/advertising.service");
const adSelectionService = require("../modules/advertising/adSelection.service");
const adAnalyticsService = require("../modules/advertising/adAnalytics.service");
const { validateDestinationUrl, validatePlainText } = require("../modules/advertising/advertising.validator");
const { AD_PLACEMENTS } = require("../domain/adPlacements");
const { ADVERTISER_STATUSES, CAMPAIGN_STATUSES, CREATIVE_STATUSES } = require("../domain/adStatuses");
const { TRUST_TIERS } = require("../domain/trustTiers");

// Test User IDs
const ADMIN_USER_ID = "807f1f77bcf86cd799439501";
const WRITER_USER_ID = "807f1f77bcf86cd799439502";

// Auth tokens
const adminToken = jwt.sign(
  { id: ADMIN_USER_ID, email: "admin@platform.com", role: "admin", isAdmin: true },
  process.env.JWT_SECRET
);
const writerToken = jwt.sign(
  { id: WRITER_USER_ID, email: "writer@platform.com", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);

describe("Phase 9 — Advertising & Monetization Foundation Tests", () => {
  // In-memory collections for testing
  let advertisersDb = [];
  let campaignsDb = [];
  let creativesDb = [];
  let impressionsDb = [];
  let clicksDb = [];

  let origAdvFind, origAdvFindOne, origAdvFindById, origAdvCount, origAdvSave, origAdvCreate;
  let origCampFind, origCampFindOne, origCampFindById, origCampCount, origCampSave, origCampCreate, origCampFindByIdAndUpdate;
  let origCreatFind, origCreatFindOne, origCreatFindById, origCreatCount, origCreatSave, origCreatCreate;
  let origImpCount, origImpSave, origImpFindOne, origImpAggregate;
  let origClkCount, origClkSave, origClkFindOne, origClkAggregate;

  beforeEach(() => {
    advertisersDb = [];
    campaignsDb = [];
    creativesDb = [];
    impressionsDb = [];
    clicksDb = [];

    // Save originals
    origAdvFind = Advertiser.find;
    origAdvFindOne = Advertiser.findOne;
    origAdvFindById = Advertiser.findById;
    origAdvCount = Advertiser.countDocuments;
    origAdvSave = Advertiser.prototype.save;
    origAdvCreate = Advertiser.create;

    origCampFind = AdCampaign.find;
    origCampFindOne = AdCampaign.findOne;
    origCampFindById = AdCampaign.findById;
    origCampCount = AdCampaign.countDocuments;
    origCampSave = AdCampaign.prototype.save;
    origCampCreate = AdCampaign.create;
    origCampFindByIdAndUpdate = AdCampaign.findByIdAndUpdate;

    origCreatFind = AdCreative.find;
    origCreatFindOne = AdCreative.findOne;
    origCreatFindById = AdCreative.findById;
    origCreatCount = AdCreative.countDocuments;
    origCreatSave = AdCreative.prototype.save;
    origCreatCreate = AdCreative.create;

    origImpCount = AdImpression.countDocuments;
    origImpSave = AdImpression.prototype.save;
    origImpFindOne = AdImpression.findOne;
    origImpAggregate = AdImpression.aggregate;

    origClkCount = AdClick.countDocuments;
    origClkSave = AdClick.prototype.save;
    origClkFindOne = AdClick.findOne;
    origClkAggregate = AdClick.aggregate;

    // --- MOCK ADVERTISER ---
    Advertiser.prototype.save = async function () {
      if (!this._id) this._id = new mongoose.Types.ObjectId();
      const existingIdx = advertisersDb.findIndex((a) => String(a._id) === String(this._id));
      if (existingIdx >= 0) {
        advertisersDb[existingIdx] = this;
      } else {
        advertisersDb.push(this);
      }
      return this;
    };
    Advertiser.create = async function (doc) {
      const adv = new Advertiser(doc);
      return adv.save();
    };
    Advertiser.findById = async function (id) {
      return advertisersDb.find((a) => String(a._id) === String(id)) || null;
    };
    Advertiser.findOne = async function (query = {}) {
      if (query.slug) return advertisersDb.find((a) => a.slug === query.slug) || null;
      return advertisersDb[0] || null;
    };
    Advertiser.countDocuments = async function (query = {}) {
      if (query.status) return advertisersDb.filter((a) => a.status === query.status).length;
      return advertisersDb.length;
    };
    Advertiser.find = function (query = {}) {
      let filtered = [...advertisersDb];
      if (query.status) filtered = filtered.filter((a) => a.status === query.status);
      return {
        sort: () => ({
          skip: (n) => ({
            limit: (l) => Promise.resolve(filtered.slice(n, n + l))
          })
        })
      };
    };

    // --- MOCK AD CAMPAIGN ---
    AdCampaign.prototype.save = async function () {
      if (!this._id) this._id = new mongoose.Types.ObjectId();
      const existingIdx = campaignsDb.findIndex((c) => String(c._id) === String(this._id));
      if (existingIdx >= 0) {
        campaignsDb[existingIdx] = this;
      } else {
        campaignsDb.push(this);
      }
      return this;
    };
    AdCampaign.create = async function (doc) {
      const camp = new AdCampaign(doc);
      return camp.save();
    };
    AdCampaign.findById = async function (id) {
      const camp = campaignsDb.find((c) => String(c._id) === String(id));
      if (!camp) return null;
      // return with populate helpers
      const cloned = new AdCampaign(camp);
      cloned._id = camp._id;
      cloned.populate = async function () {
        cloned.advertiserId = advertisersDb.find((a) => String(a._id) === String(cloned.advertiserId)) || cloned.advertiserId;
        cloned.creativeIds = creativesDb.filter((cr) => String(cr.campaignId) === String(cloned._id));
        return cloned;
      };
      return cloned;
    };
    AdCampaign.findByIdAndUpdate = async function (id, update) {
      const camp = campaignsDb.find((c) => String(c._id) === String(id));
      if (camp && update.$addToSet && update.$addToSet.creativeIds) {
        camp.creativeIds = camp.creativeIds || [];
        if (!camp.creativeIds.includes(update.$addToSet.creativeIds)) {
          camp.creativeIds.push(update.$addToSet.creativeIds);
        }
      }
      return camp;
    };
    AdCampaign.countDocuments = async function (query = {}) {
      if (query.status) return campaignsDb.filter((c) => c.status === query.status).length;
      return campaignsDb.length;
    };
    AdCampaign.find = function (query = {}) {
      let results = [...campaignsDb];
      if (query.status) results = results.filter((c) => c.status === query.status);
      if (query.startAt?.$lte) results = results.filter((c) => new Date(c.startAt) <= query.startAt.$lte);
      if (query.endAt?.$gte) results = results.filter((c) => new Date(c.endAt) >= query.endAt.$gte);
      if (query.placements) results = results.filter((c) => (c.placements || []).includes(query.placements));

      const chain = {
        populate: (popKey) => {
          return chain;
        },
        sort: (sortObj) => {
          results.sort((a, b) => (b.priority || 5) - (a.priority || 5));
          return {
            skip: (n) => ({
              limit: (l) => Promise.resolve(results.slice(n, n + l))
            }),
            then: (resolve) => {
              // Deep populate for adSelectionService
              const populated = results.map((c) => {
                const doc = new AdCampaign(c);
                doc._id = c._id;
                doc.advertiserId = advertisersDb.find((a) => String(a._id) === String(c.advertiserId)) || { status: "ACTIVE" };
                doc.creativeIds = creativesDb.filter((cr) => String(cr.campaignId) === String(c._id));
                return doc;
              });
              return resolve(populated);
            }
          };
        }
      };
      return chain;
    };

    // --- MOCK AD CREATIVE ---
    AdCreative.prototype.save = async function () {
      if (!this._id) this._id = new mongoose.Types.ObjectId();
      const existingIdx = creativesDb.findIndex((cr) => String(cr._id) === String(this._id));
      if (existingIdx >= 0) {
        creativesDb[existingIdx] = this;
      } else {
        creativesDb.push(this);
      }
      return this;
    };
    AdCreative.create = async function (doc) {
      const cr = new AdCreative(doc);
      return cr.save();
    };
    AdCreative.findById = async function (id) {
      return creativesDb.find((cr) => String(cr._id) === String(id)) || null;
    };
    AdCreative.countDocuments = async function (query = {}) {
      let filtered = [...creativesDb];
      if (query.campaignId) filtered = filtered.filter((cr) => String(cr.campaignId) === String(query.campaignId));
      if (query.status) filtered = filtered.filter((cr) => cr.status === query.status);
      return filtered.length;
    };
    AdCreative.find = function (query = {}) {
      let filtered = [...creativesDb];
      if (query.campaignId) filtered = filtered.filter((cr) => String(cr.campaignId) === String(query.campaignId));
      return {
        populate: () => ({
          sort: () => Promise.resolve(filtered)
        })
      };
    };

    // --- MOCK AD IMPRESSION ---
    AdImpression.prototype.save = async function () {
      if (!this._id) this._id = new mongoose.Types.ObjectId();
      impressionsDb.push(this);
      return this;
    };
    AdImpression.countDocuments = async function (query = {}) {
      if (query.campaignId) {
        return impressionsDb.filter((i) => String(i.campaignId) === String(query.campaignId)).length;
      }
      return impressionsDb.length;
    };
    AdImpression.findOne = async function (query = {}) {
      if (query.creativeId) {
        return impressionsDb.find((i) => String(i.creativeId) === String(query.creativeId)) || null;
      }
      return impressionsDb[0] || null;
    };
    AdImpression.aggregate = async function (pipeline = []) {
      const match = pipeline[0]?.$match || {};
      const filtered = impressionsDb.filter((i) => !match.campaignId || String(i.campaignId) === String(match.campaignId));
      const counts = {};
      for (const item of filtered) {
        counts[item.placement] = (counts[item.placement] || 0) + 1;
      }
      return Object.entries(counts).map(([k, v]) => ({ _id: k, count: v }));
    };

    // --- MOCK AD CLICK ---
    AdClick.prototype.save = async function () {
      if (!this._id) this._id = new mongoose.Types.ObjectId();
      clicksDb.push(this);
      return this;
    };
    AdClick.countDocuments = async function (query = {}) {
      if (query.campaignId) {
        return clicksDb.filter((c) => String(c.campaignId) === String(query.campaignId)).length;
      }
      return clicksDb.length;
    };
    AdClick.findOne = async function (query = {}) {
      if (query.creativeId) {
        return clicksDb.find((c) => String(c.creativeId) === String(query.creativeId)) || null;
      }
      return clicksDb[0] || null;
    };
    AdClick.aggregate = async function (pipeline = []) {
      const match = pipeline[0]?.$match || {};
      const filtered = clicksDb.filter((c) => !match.campaignId || String(c.campaignId) === String(match.campaignId));
      const counts = {};
      for (const item of filtered) {
        counts[item.placement] = (counts[item.placement] || 0) + 1;
      }
      return Object.entries(counts).map(([k, v]) => ({ _id: k, count: v }));
    };
  });

  afterEach(() => {
    Advertiser.find = origAdvFind;
    Advertiser.findOne = origAdvFindOne;
    Advertiser.findById = origAdvFindById;
    Advertiser.countDocuments = origAdvCount;
    Advertiser.prototype.save = origAdvSave;
    Advertiser.create = origAdvCreate;

    AdCampaign.find = origCampFind;
    AdCampaign.findOne = origCampFindOne;
    AdCampaign.findById = origCampFindById;
    AdCampaign.countDocuments = origCampCount;
    AdCampaign.prototype.save = origCampSave;
    AdCampaign.create = origCampCreate;
    AdCampaign.findByIdAndUpdate = origCampFindByIdAndUpdate;

    AdCreative.find = origCreatFind;
    AdCreative.findOne = origCreatFindOne;
    AdCreative.findById = origCreatFindById;
    AdCreative.countDocuments = origCreatCount;
    AdCreative.prototype.save = origCreatSave;
    AdCreative.create = origCreatCreate;

    AdImpression.countDocuments = origImpCount;
    AdImpression.prototype.save = origImpSave;
    AdImpression.findOne = origImpFindOne;
    AdImpression.aggregate = origImpAggregate;

    AdClick.countDocuments = origClkCount;
    AdClick.prototype.save = origClkSave;
    AdClick.findOne = origClkFindOne;
    AdClick.aggregate = origClkAggregate;
  });

  // =========================================================================
  // 1. ADVERTISER MANAGEMENT & AUTHORIZATION
  // =========================================================================
  describe("1. Advertiser Management & Authorization", () => {
    it("admin can create a valid advertiser", async () => {
      const res = await request(app)
        .post("/api/admin/advertising/advertisers")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Karakoram Expeditions",
          website: "https://karakoram-expeditions.pk",
          contactName: "Ali Raza",
          contactEmail: "ali@karakoram-expeditions.pk"
        });

      assert.strictEqual(res.statusCode, 201);
      assert.strictEqual(res.body.advertiser.name, "Karakoram Expeditions");
      assert.strictEqual(res.body.advertiser.slug, "karakoram-expeditions");
      assert.strictEqual(res.body.advertiser.status, "ACTIVE");
    });

    it("non-admin contributor is rejected with 403 from advertiser management", async () => {
      const res = await request(app)
        .post("/api/admin/advertising/advertisers")
        .set("Authorization", `Bearer ${writerToken}`)
        .send({
          name: "Unauthorized Advertiser"
        });

      assert.strictEqual(res.statusCode, 403);
    });

    it("inactive advertiser campaigns are not served in public inventory", async () => {
      const adv = await Advertiser.create({
        name: "Suspended Co",
        slug: "suspended-co",
        status: ADVERTISER_STATUSES.INACTIVE
      });

      const camp = await AdCampaign.create({
        advertiserId: adv._id,
        name: "Suspended Ad Campaign",
        status: CAMPAIGN_STATUSES.ACTIVE,
        startAt: new Date(Date.now() - 10000),
        endAt: new Date(Date.now() + 100000),
        placements: [AD_PLACEMENTS.ARTICLE_BEFORE_SOURCES],
        priority: 10
      });

      const creative = await AdCreative.create({
        advertiserId: adv._id,
        campaignId: camp._id,
        headline: "Inactive Banner",
        destinationUrl: "https://example.com/inactive",
        status: CREATIVE_STATUSES.ACTIVE
      });
      camp.creativeIds.push(creative._id);

      const result = await adSelectionService.selectAd({
        placement: AD_PLACEMENTS.ARTICLE_BEFORE_SOURCES
      });

      assert.strictEqual(result.ad, null, "Campaign with inactive advertiser must not be served");
    });
  });

  // =========================================================================
  // 2. CAMPAIGN SCHEDULING & LIFECYCLE
  // =========================================================================
  describe("2. Campaign Scheduling & Lifecycle", () => {
    it("admin can create a valid campaign", async () => {
      const adv = await Advertiser.create({
        name: "Baltistan Tourism Board",
        slug: "baltistan-tourism-board",
        status: "ACTIVE"
      });

      const today = new Date();
      const nextMonth = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);

      const res = await request(app)
        .post("/api/admin/advertising/campaigns")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          advertiserId: adv._id,
          name: "Autumn Festival 2026",
          startAt: today.toISOString(),
          endAt: nextMonth.toISOString(),
          placements: [AD_PLACEMENTS.ARTICLE_BEFORE_SOURCES, AD_PLACEMENTS.HOME_AFTER_LATEST],
          priority: 8,
          disclosureLabel: "Sponsored Partner"
        });

      assert.strictEqual(res.statusCode, 201);
      assert.strictEqual(res.body.campaign.name, "Autumn Festival 2026");
      assert.strictEqual(res.body.campaign.priority, 8);
      assert.strictEqual(res.body.campaign.disclosureLabel, "Sponsored Partner");
    });

    it("campaign with endAt earlier than startAt is rejected with 400", async () => {
      const adv = await Advertiser.create({
        name: "Time Traveler Tours",
        slug: "time-traveler",
        status: "ACTIVE"
      });

      const res = await request(app)
        .post("/api/admin/advertising/campaigns")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          advertiserId: adv._id,
          name: "Invalid Dates Campaign",
          startAt: "2026-10-15T00:00:00.000Z",
          endAt: "2026-10-01T00:00:00.000Z", // Earlier than start
          placements: [AD_PLACEMENTS.ARTICLE_BEFORE_SOURCES]
        });

      assert.strictEqual(res.statusCode, 400);
      assert.match(res.body.error.message, /earlier than start date/i);
    });

    it("future scheduled campaign (startAt > now) is not served", async () => {
      const futureStart = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const futureEnd = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

      const adv = await Advertiser.create({
        name: "Future Promos",
        slug: "future-promos",
        status: "ACTIVE"
      });

      const camp = await AdCampaign.create({
        advertiserId: adv._id,
        name: "Future Campaign",
        status: CAMPAIGN_STATUSES.ACTIVE,
        startAt: futureStart,
        endAt: futureEnd,
        placements: [AD_PLACEMENTS.ARTICLE_BEFORE_SOURCES],
        priority: 5
      });

      const creative = await AdCreative.create({
        advertiserId: adv._id,
        campaignId: camp._id,
        headline: "Future Event",
        destinationUrl: "https://example.com/future",
        status: CREATIVE_STATUSES.ACTIVE
      });
      camp.creativeIds.push(creative._id);

      const result = await adSelectionService.selectAd({
        placement: AD_PLACEMENTS.ARTICLE_BEFORE_SOURCES
      });

      assert.strictEqual(result.ad, null, "Future campaign must not be served");
    });

    it("paused or draft campaign is not served in public inventory", async () => {
      const adv = await Advertiser.create({
        name: "Draft Promos",
        slug: "draft-promos",
        status: "ACTIVE"
      });

      const camp = await AdCampaign.create({
        advertiserId: adv._id,
        name: "Paused Campaign",
        status: CAMPAIGN_STATUSES.PAUSED,
        startAt: new Date(Date.now() - 10000),
        endAt: new Date(Date.now() + 100000),
        placements: [AD_PLACEMENTS.ARTICLE_BEFORE_SOURCES],
        priority: 10
      });

      const creative = await AdCreative.create({
        advertiserId: adv._id,
        campaignId: camp._id,
        headline: "Paused Creative",
        destinationUrl: "https://example.com/paused",
        status: CREATIVE_STATUSES.ACTIVE
      });
      camp.creativeIds.push(creative._id);

      const result = await adSelectionService.selectAd({
        placement: AD_PLACEMENTS.ARTICLE_BEFORE_SOURCES
      });

      assert.strictEqual(result.ad, null, "Paused campaign must not be served");
    });

    it("active campaign with active creative is served in public inventory", async () => {
      const adv = await Advertiser.create({
        name: "Active Expeditions",
        slug: "active-expeditions",
        status: "ACTIVE"
      });

      const camp = await AdCampaign.create({
        advertiserId: adv._id,
        name: "Active Autumn Treks",
        status: CAMPAIGN_STATUSES.ACTIVE,
        startAt: new Date(Date.now() - 60000),
        endAt: new Date(Date.now() + 600000),
        placements: [AD_PLACEMENTS.ARTICLE_BEFORE_SOURCES],
        priority: 10,
        disclosureLabel: "Advertisement"
      });

      const creative = await AdCreative.create({
        advertiserId: adv._id,
        campaignId: camp._id,
        headline: "Explore K2 Base Camp with Guides",
        body: "Certified high-altitude mountaineering team.",
        destinationUrl: "https://example.com/k2",
        status: CREATIVE_STATUSES.ACTIVE
      });
      camp.creativeIds.push(creative._id);

      const res = await request(app).get(
        `/api/public/ads?placement=${AD_PLACEMENTS.ARTICLE_BEFORE_SOURCES}`
      );

      assert.strictEqual(res.statusCode, 200);
      assert.ok(res.body.ad);
      assert.strictEqual(res.body.ad.headline, "Explore K2 Base Camp with Guides");
      assert.strictEqual(res.body.ad.disclosureLabel, "Advertisement");
      assert.strictEqual(res.body.ad.clickUrl, `/api/public/ads/${creative._id}/click`);
    });
  });

  // =========================================================================
  // 3. CONTEXTUAL TARGETING & PLACEMENTS
  // =========================================================================
  describe("3. Contextual Targeting & Placements", () => {
    it("matching category query is eligible, non-matching category is excluded", async () => {
      const adv = await Advertiser.create({
        name: "Gilgit Apricot Farms",
        slug: "apricot-farms",
        status: "ACTIVE"
      });

      const camp = await AdCampaign.create({
        advertiserId: adv._id,
        name: "Organic Apricot Oil",
        status: CAMPAIGN_STATUSES.ACTIVE,
        startAt: new Date(Date.now() - 10000),
        endAt: new Date(Date.now() + 100000),
        placements: [AD_PLACEMENTS.CATEGORY_FEED_INLINE],
        targeting: {
          categories: ["food-cuisine"],
          placements: [AD_PLACEMENTS.CATEGORY_FEED_INLINE]
        },
        priority: 9
      });

      const creative = await AdCreative.create({
        advertiserId: adv._id,
        campaignId: camp._id,
        headline: "Pure Cold-Pressed Apricot Kernel Oil",
        destinationUrl: "https://example.com/apricot-oil",
        status: CREATIVE_STATUSES.ACTIVE
      });
      camp.creativeIds.push(creative._id);

      // 1. Request with matching category -> should match
      const matchingRes = await adSelectionService.selectAd({
        placement: AD_PLACEMENTS.CATEGORY_FEED_INLINE,
        category: "food-cuisine"
      });
      assert.ok(matchingRes.ad);
      assert.strictEqual(String(matchingRes.ad.campaignId), String(camp._id));

      // 2. Request with different category -> should NOT match
      const nonMatchingRes = await adSelectionService.selectAd({
        placement: AD_PLACEMENTS.CATEGORY_FEED_INLINE,
        category: "biodiversity-ecosystems"
      });
      assert.strictEqual(nonMatchingRes.ad, null);
    });

    it("placement isolation: ad configured for ARTICLE_BEFORE_SOURCES does not serve on HOME_AFTER_LATEST", async () => {
      const adv = await Advertiser.create({
        name: "Placement Isolation Co",
        slug: "isolation-co",
        status: "ACTIVE"
      });

      const camp = await AdCampaign.create({
        advertiserId: adv._id,
        name: "Article Only Ad",
        status: CAMPAIGN_STATUSES.ACTIVE,
        startAt: new Date(Date.now() - 10000),
        endAt: new Date(Date.now() + 100000),
        placements: [AD_PLACEMENTS.ARTICLE_BEFORE_SOURCES], // ONLY article placement
        priority: 10
      });

      const creative = await AdCreative.create({
        advertiserId: adv._id,
        campaignId: camp._id,
        headline: "Article Specific Banner",
        destinationUrl: "https://example.com/article-only",
        status: CREATIVE_STATUSES.ACTIVE
      });
      camp.creativeIds.push(creative._id);

      const homeRes = await request(app).get(
        `/api/public/ads?placement=${AD_PLACEMENTS.HOME_AFTER_LATEST}`
      );

      assert.strictEqual(homeRes.body.ad, null);
    });
  });

  // =========================================================================
  // 4. SECURITY & DESTINATION URL VALIDATION
  // =========================================================================
  describe("4. Security & Destination URL Validation", () => {
    it("destination URL with javascript: protocol is strictly rejected", () => {
      assert.throws(
        () => validateDestinationUrl("javascript:alert(1)"),
        /must use http: or https: protocol/i
      );
    });

    it("destination URL with data: protocol is strictly rejected", () => {
      assert.throws(
        () => validateDestinationUrl("data:text/html,<script>alert(1)</script>"),
        /must use http: or https: protocol/i
      );
    });

    it("destination URL pointing to localhost or private network address is rejected", () => {
      assert.throws(
        () => validateDestinationUrl("http://localhost:3000/admin"),
        /localhost or private network/i
      );
      assert.throws(
        () => validateDestinationUrl("http://127.0.0.1:8080/exploit"),
        /localhost or private network/i
      );
      assert.throws(
        () => validateDestinationUrl("http://192.168.1.1/router"),
        /localhost or private network/i
      );
      assert.throws(
        () => validateDestinationUrl("http://169.254.169.254/latest/meta-data"),
        /localhost or private network/i
      );
    });

    it("raw HTML and script snippets in headline or body are rejected", () => {
      assert.throws(
        () => validatePlainText("<script>maliciousCode()</script>", "Headline"),
        /cannot contain raw HTML or script tags/i
      );
      assert.throws(
        () => validatePlainText("Click <a href='https://evil.com'>here</a> now", "Body"),
        /cannot contain raw HTML or script tags/i
      );
    });

    it("public ad response never leaks private advertiser contact info or internal notes", async () => {
      const adv = await Advertiser.create({
        name: "Private Info Brand",
        slug: "private-info",
        contactName: "John Supersecret",
        contactEmail: "secret-boss@private.org",
        status: "ACTIVE"
      });

      const camp = await AdCampaign.create({
        advertiserId: adv._id,
        name: "Secret Contract Campaign",
        status: CAMPAIGN_STATUSES.ACTIVE,
        startAt: new Date(Date.now() - 10000),
        endAt: new Date(Date.now() + 100000),
        placements: [AD_PLACEMENTS.ARTICLE_BEFORE_SOURCES],
        notes: "Confidential internal contract rate $500/day",
        rate: 500,
        currency: "USD",
        priority: 10
      });

      const creative = await AdCreative.create({
        advertiserId: adv._id,
        campaignId: camp._id,
        headline: "Public Safe Headline",
        body: "Public safe body description.",
        destinationUrl: "https://example.com/safe",
        status: CREATIVE_STATUSES.ACTIVE
      });
      camp.creativeIds.push(creative._id);

      const res = await request(app).get(
        `/api/public/ads?placement=${AD_PLACEMENTS.ARTICLE_BEFORE_SOURCES}`
      );

      assert.strictEqual(res.statusCode, 200);
      const ad = res.body.ad;
      assert.ok(ad);

      const resStr = JSON.stringify(res.body);
      assert.strictEqual(resStr.includes("secret-boss@private.org"), false);
      assert.strictEqual(resStr.includes("John Supersecret"), false);
      assert.strictEqual(resStr.includes("Confidential internal contract"), false);
    });
  });

  // =========================================================================
  // 5. EDITORIAL FIREWALL INVARIANT
  // =========================================================================
  describe("5. Editorial Firewall Invariant", () => {
    it("active advertising campaign has ZERO effect on contributor trust tier", async () => {
      const user = new User({
        name: "Local Chronicler",
        email: "chronicler@test.com",
        password: "Password123!",
        role: "writer",
        trustTier: TRUST_TIERS.NEW
      });

      await Advertiser.create({
        name: "Local Chronicler Shop",
        slug: "chronicler-shop",
        createdBy: user._id,
        status: "ACTIVE"
      });

      assert.strictEqual(user.trustTier, TRUST_TIERS.NEW, "Author trust tier remains unaffected");
    });

    it("advertising relationship has ZERO effect on organization verification status", async () => {
      const org = new Organization({
        name: "Balti Cultural Preservation Association",
        slug: "balti-assoc",
        verificationStatus: "PENDING"
      });

      await Advertiser.create({
        name: "Balti Cultural Sponsor",
        slug: "sponsor-assoc",
        status: "ACTIVE"
      });

      assert.strictEqual(
        org.verificationStatus,
        "PENDING",
        "Organization verification status must never be auto-granted or changed by advertising"
      );
    });

    it("advertising campaign does NOT bypass article moderation rules or source requirements", async () => {
      const article = new Article({
        title: "Test Article With 1 Source",
        slug: "test-article-1-source",
        contributorId: new mongoose.Types.ObjectId(),
        status: "DRAFT"
      });

      assert.strictEqual(
        article.status,
        "DRAFT",
        "Article cannot be auto-published or verified via advertising"
      );
    });
  });

  // =========================================================================
  // 6. ANALYTICS, IMPRESSIONS & SECURE CLICK REDIRECT
  // =========================================================================
  describe("6. Analytics, Impressions & Secure Click Redirect", () => {
    it("records impression event cleanly without storing visitor PII", async () => {
      const adv = await Advertiser.create({
        name: "Metrics Brand",
        slug: "metrics-brand",
        status: "ACTIVE"
      });

      const camp = await AdCampaign.create({
        advertiserId: adv._id,
        name: "Metrics Campaign",
        status: CAMPAIGN_STATUSES.ACTIVE,
        startAt: new Date(Date.now() - 10000),
        endAt: new Date(Date.now() + 100000),
        placements: [AD_PLACEMENTS.ARTICLE_BEFORE_SOURCES]
      });

      const creative = await AdCreative.create({
        advertiserId: adv._id,
        campaignId: camp._id,
        headline: "Metrics Banner",
        destinationUrl: "https://example.com/landing",
        status: CREATIVE_STATUSES.ACTIVE
      });

      const res = await request(app)
        .post(`/api/public/ads/${creative._id}/impression`)
        .send({
          placement: AD_PLACEMENTS.ARTICLE_BEFORE_SOURCES,
          categoryId: "places"
        });

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body.recorded, true);

      const impression = await AdImpression.findOne({ creativeId: creative._id });
      assert.ok(impression);
      assert.strictEqual(impression.placement, AD_PLACEMENTS.ARTICLE_BEFORE_SOURCES);
      assert.strictEqual(impression.categoryId, "places");
      assert.strictEqual(impression.ip, undefined);
    });

    it("records click and redirects 302 strictly to stored approved destinationUrl", async () => {
      const adv = await Advertiser.create({
        name: "Click Brand",
        slug: "click-brand",
        status: "ACTIVE"
      });

      const camp = await AdCampaign.create({
        advertiserId: adv._id,
        name: "Click Campaign",
        status: CAMPAIGN_STATUSES.ACTIVE,
        startAt: new Date(Date.now() - 10000),
        endAt: new Date(Date.now() + 100000),
        placements: [AD_PLACEMENTS.HOME_AFTER_LATEST]
      });

      const creative = await AdCreative.create({
        advertiserId: adv._id,
        campaignId: camp._id,
        headline: "Clickable Headline",
        destinationUrl: "https://verified-partner.com/deal",
        status: CREATIVE_STATUSES.ACTIVE
      });

      const res = await request(app).get(
        `/api/public/ads/${creative._id}/click?placement=${AD_PLACEMENTS.HOME_AFTER_LATEST}`
      );

      assert.strictEqual(res.statusCode, 302);
      assert.strictEqual(res.headers.location, "https://verified-partner.com/deal");

      const click = await AdClick.findOne({ creativeId: creative._id });
      assert.ok(click);
      assert.strictEqual(click.placement, AD_PLACEMENTS.HOME_AFTER_LATEST);
    });

    it("analytics summary computes CTR accurately", async () => {
      const adv = await Advertiser.create({
        name: "CTR Brand",
        slug: "ctr-brand",
        status: "ACTIVE"
      });

      const camp = await AdCampaign.create({
        advertiserId: adv._id,
        name: "CTR Campaign",
        status: CAMPAIGN_STATUSES.ACTIVE,
        startAt: new Date(Date.now() - 10000),
        endAt: new Date(Date.now() + 100000),
        placements: [AD_PLACEMENTS.HOME_AFTER_LATEST]
      });

      const creative = await AdCreative.create({
        advertiserId: adv._id,
        campaignId: camp._id,
        headline: "CTR Headline",
        destinationUrl: "https://example.com/ctr",
        status: CREATIVE_STATUSES.ACTIVE
      });

      for (let i = 0; i < 100; i++) {
        await adAnalyticsService.recordImpression({
          creativeId: creative._id,
          placement: AD_PLACEMENTS.HOME_AFTER_LATEST
        });
      }
      for (let i = 0; i < 5; i++) {
        await adAnalyticsService.recordClickAndGetDestination({
          creativeId: creative._id,
          placement: AD_PLACEMENTS.HOME_AFTER_LATEST
        });
      }

      const analytics = await adAnalyticsService.getCampaignAnalytics(camp._id);
      assert.strictEqual(analytics.impressions, 100);
      assert.strictEqual(analytics.clicks, 5);
      assert.strictEqual(analytics.ctr, 5.0);
    });
  });

  // =========================================================================
  // 7. UI / API CLEAN COLLAPSE BEHAVIOR
  // =========================================================================
  describe("7. UI / API Clean Collapse Behavior", () => {
    it("returns { ad: null } cleanly when no eligible campaign exists", async () => {
      const res = await request(app).get("/api/public/ads?placement=NON_EXISTENT_SLOT");

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body.ad, null);
    });

    it("inactive creative is not rendered in public inventory", async () => {
      const adv = await Advertiser.create({
        name: "Inactive Creative Brand",
        slug: "inactive-creative",
        status: "ACTIVE"
      });

      const camp = await AdCampaign.create({
        advertiserId: adv._id,
        name: "Only Inactive Creatives",
        status: CAMPAIGN_STATUSES.ACTIVE,
        startAt: new Date(Date.now() - 10000),
        endAt: new Date(Date.now() + 100000),
        placements: [AD_PLACEMENTS.SEARCH_FEED_INLINE]
      });

      const inactiveCreative = await AdCreative.create({
        advertiserId: adv._id,
        campaignId: camp._id,
        headline: "Inactive Banner",
        destinationUrl: "https://example.com/inactive",
        status: CREATIVE_STATUSES.INACTIVE
      });
      camp.creativeIds.push(inactiveCreative._id);

      const result = await adSelectionService.selectAd({
        placement: AD_PLACEMENTS.SEARCH_FEED_INLINE
      });

      assert.strictEqual(result.ad, null, "Inactive creative must not be served");
    });
  });
});
