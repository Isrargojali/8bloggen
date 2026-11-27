// server/modules/advertising/adSelection.service.js

const AdCampaign = require("../../models/AdCampaign");
const AdCreative = require("../../models/AdCreative");
const { CAMPAIGN_STATUSES, ADVERTISER_STATUSES, CREATIVE_STATUSES } = require("../../domain/adStatuses");

class AdSelectionService {
  /**
   * Selects an eligible ad creative for a given placement and context.
   * 
   * @param {Object} options
   * @param {string} options.placement - Controlled ad placement key
   * @param {string} [options.category] - Optional category slug or key
   * @param {string} [options.articleId] - Optional current article id
   * @param {Array<string>} [options.excludeCreativeIds] - Creative IDs to deduplicate on the same page
   * @returns {Promise<{ ad: Object | null }>}
   */
  async selectAd({ placement, category, articleId, excludeCreativeIds = [] } = {}) {
    if (!placement) {
      return { ad: null };
    }

    const now = new Date();

    // 1. Query active scheduled campaigns matching time window
    const eligibleCampaigns = await AdCampaign.find({
      status: CAMPAIGN_STATUSES.ACTIVE,
      startAt: { $lte: now },
      endAt: { $gte: now },
      $or: [
        { placements: placement },
        { "targeting.placements": placement }
      ]
    })
      .populate("advertiserId", "status name")
      .populate({
        path: "creativeIds",
        match: { status: CREATIVE_STATUSES.ACTIVE },
        populate: { path: "mediaAssetId" }
      })
      .sort({ priority: -1, updatedAt: -1 });

    if (!eligibleCampaigns || eligibleCampaigns.length === 0) {
      return { ad: null };
    }

    // 2. Filter campaigns by advertiser status, category targeting, and active creatives
    const matchingCampaigns = [];
    const normalizedCategory = category ? category.toLowerCase().trim() : null;

    for (const campaign of eligibleCampaigns) {
      // Advertiser must be active
      if (!campaign.advertiserId || campaign.advertiserId.status !== ADVERTISER_STATUSES.ACTIVE) {
        continue;
      }

      // Placement check
      const campaignPlacements = campaign.placements || [];
      const targetedPlacements = campaign.targeting?.placements || [];
      const isPlacementSupported =
        campaignPlacements.includes(placement) ||
        targetedPlacements.includes(placement);
      if (!isPlacementSupported) {
        continue;
      }

      // Contextual Category Targeting
      const targetCategories = campaign.targeting?.categories || [];
      if (targetCategories.length > 0) {
        if (!normalizedCategory || !targetCategories.includes(normalizedCategory)) {
          continue; // Mismatch with category target
        }
      }

      // Must have at least one active creative
      const activeCreatives = (campaign.creativeIds || []).filter(
        (c) => c && c.status === CREATIVE_STATUSES.ACTIVE
      );

      if (activeCreatives.length === 0) {
        continue;
      }

      matchingCampaigns.push({
        campaign,
        activeCreatives
      });
    }

    if (matchingCampaigns.length === 0) {
      return { ad: null };
    }

    // 3. Selection Strategy:
    // Highest priority first. If multiple tie for top priority, pick fair random or rotational candidate.
    const topPriority = matchingCampaigns[0].campaign.priority;
    const topCandidates = matchingCampaigns.filter((c) => c.campaign.priority === topPriority);
    const chosenCandidate = topCandidates[Math.floor(Math.random() * topCandidates.length)];

    const { campaign, activeCreatives } = chosenCandidate;

    // 4. Creative Selection & Page Deduplication
    let selectedCreative = activeCreatives.find(
      (c) => !excludeCreativeIds.map(String).includes(String(c._id))
    );

    // Fallback if all creatives were excluded on this page
    if (!selectedCreative) {
      selectedCreative = activeCreatives[0];
    }

    // 5. Construct Safe Sanitized Public Ad Payload
    // Never leak advertiser email, notes, billing rates, or admin internals
    let mediaPayload = null;
    if (selectedCreative.mediaAssetId) {
      const media = selectedCreative.mediaAssetId;
      mediaPayload = {
        url: media.variants?.card?.url || media.variants?.large?.url || media.url,
        altText: selectedCreative.altText || media.altText || selectedCreative.headline,
        width: media.width || selectedCreative.dimensions?.width,
        height: media.height || selectedCreative.dimensions?.height
      };
    }

    return {
      ad: {
        creativeId: selectedCreative._id,
        campaignId: campaign._id,
        headline: selectedCreative.headline,
        body: selectedCreative.body || "",
        type: selectedCreative.type,
        disclosureLabel: campaign.disclosureLabel || "Advertisement",
        media: mediaPayload,
        altText: selectedCreative.altText || selectedCreative.headline,
        clickUrl: `/api/public/ads/${selectedCreative._id}/click`,
        placement
      }
    };
  }
}

module.exports = new AdSelectionService();
