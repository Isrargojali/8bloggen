// server/modules/advertising/adAnalytics.service.js

const AdImpression = require("../../models/AdImpression");
const AdClick = require("../../models/AdClick");
const AdCreative = require("../../models/AdCreative");
const AdCampaign = require("../../models/AdCampaign");
const Advertiser = require("../../models/Advertiser");

class AdAnalyticsService {
  /**
   * Records an ad impression event cleanly without storing visitor PII.
   */
  async recordImpression({ creativeId, placement, articleId, categoryId } = {}) {
    if (!creativeId) {
      throw new Error("creativeId is required to record impression.");
    }

    const creative = await AdCreative.findById(creativeId);
    if (!creative) {
      throw new Error("Creative not found.");
    }

    const impression = new AdImpression({
      campaignId: creative.campaignId,
      creativeId: creative._id,
      placement: placement || "UNKNOWN",
      articleId: articleId || undefined,
      categoryId: categoryId || undefined,
      occurredAt: new Date()
    });

    await impression.save();
    return impression;
  }

  /**
   * Records an ad click and resolves the verified, approved destination URL.
   */
  async recordClickAndGetDestination({ creativeId, placement, articleId } = {}) {
    if (!creativeId) {
      throw new Error("creativeId is required to record click.");
    }

    const creative = await AdCreative.findById(creativeId);
    if (!creative) {
      throw new Error("Creative not found.");
    }

    const click = new AdClick({
      campaignId: creative.campaignId,
      creativeId: creative._id,
      placement: placement || "UNKNOWN",
      articleId: articleId || undefined,
      occurredAt: new Date()
    });

    await click.save();

    // Return stored, validated destination URL
    return creative.destinationUrl;
  }

  /**
   * Aggregates platform-wide advertising summary for admin operations.
   */
  async getSummary() {
    const [
      totalAdvertisers,
      activeAdvertisers,
      totalCampaigns,
      activeCampaigns,
      scheduledCampaigns,
      completedCampaigns,
      totalImpressions,
      totalClicks
    ] = await Promise.all([
      Advertiser.countDocuments(),
      Advertiser.countDocuments({ status: "ACTIVE" }),
      AdCampaign.countDocuments(),
      AdCampaign.countDocuments({ status: "ACTIVE" }),
      AdCampaign.countDocuments({ status: "SCHEDULED" }),
      AdCampaign.countDocuments({ status: "COMPLETED" }),
      AdImpression.countDocuments(),
      AdClick.countDocuments()
    ]);

    const ctr = totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0;

    return {
      overview: {
        totalAdvertisers,
        activeAdvertisers,
        totalCampaigns,
        activeCampaigns,
        scheduledCampaigns,
        completedCampaigns,
        totalImpressions,
        totalClicks,
        ctr
      }
    };
  }

  /**
   * Aggregates analytics for a specific campaign.
   */
  async getCampaignAnalytics(campaignId) {
    const campaign = await AdCampaign.findById(campaignId);
    if (!campaign) {
      throw new Error("Campaign not found.");
    }

    const [impressionsCount, clicksCount, impressionsByPlacement, clicksByPlacement] = await Promise.all([
      AdImpression.countDocuments({ campaignId }),
      AdClick.countDocuments({ campaignId }),
      AdImpression.aggregate([
        { $match: { campaignId: campaign._id } },
        { $group: { _id: "$placement", count: { $sum: 1 } } }
      ]),
      AdClick.aggregate([
        { $match: { campaignId: campaign._id } },
        { $group: { _id: "$placement", count: { $sum: 1 } } }
      ])
    ]);

    const ctr = impressionsCount > 0 ? Number(((clicksCount / impressionsCount) * 100).toFixed(2)) : 0;

    const placementsMap = {};
    for (const item of impressionsByPlacement) {
      placementsMap[item._id] = { placement: item._id, impressions: item.count, clicks: 0, ctr: 0 };
    }
    for (const item of clicksByPlacement) {
      if (!placementsMap[item._id]) {
        placementsMap[item._id] = { placement: item._id, impressions: 0, clicks: item.count, ctr: 0 };
      } else {
        placementsMap[item._id].clicks = item.count;
      }
    }

    const placements = Object.values(placementsMap).map((p) => ({
      ...p,
      ctr: p.impressions > 0 ? Number(((p.clicks / p.impressions) * 100).toFixed(2)) : 0
    }));

    return {
      campaignId: campaign._id,
      name: campaign.name,
      status: campaign.status,
      impressions: impressionsCount,
      clicks: clicksCount,
      ctr,
      placements
    };
  }
}

module.exports = new AdAnalyticsService();
