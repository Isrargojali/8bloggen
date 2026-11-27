// server/modules/advertising/advertising.service.js

const Advertiser = require("../../models/Advertiser");
const AdCampaign = require("../../models/AdCampaign");
const AdCreative = require("../../models/AdCreative");
const MediaAsset = require("../../models/MediaAsset");
const { ADVERTISER_STATUSES, CAMPAIGN_STATUSES, CREATIVE_STATUSES } = require("../../domain/adStatuses");
const { validateCampaignPayload, validateCreativePayload, validatePlainText } = require("./advertising.validator");

function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w-]+/g, "")
    .replace(/--+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "");
}

class AdvertisingService {
  // =========================================================================
  // ADVERTISER OPERATIONS
  // =========================================================================

  async createAdvertiser({ name, website, contactName, contactEmail, status, userId }) {
    if (!name || typeof name !== "string" || !name.trim()) {
      throw new Error("Advertiser name is required.");
    }

    const trimmedName = validatePlainText(name, "Advertiser name");
    let baseSlug = slugify(trimmedName) || "advertiser";
    let slug = baseSlug;
    let collision = 1;

    while (await Advertiser.findOne({ slug })) {
      slug = `${baseSlug}-${collision}`;
      collision += 1;
    }

    const advertiser = new Advertiser({
      name: trimmedName,
      slug,
      website: website ? website.trim() : undefined,
      contactName: contactName ? validatePlainText(contactName, "Contact name") : undefined,
      contactEmail: contactEmail ? contactEmail.trim().toLowerCase() : undefined,
      status: status || ADVERTISER_STATUSES.ACTIVE,
      createdBy: userId
    });

    await advertiser.save();
    return advertiser;
  }

  async updateAdvertiser(advertiserId, updates) {
    const advertiser = await Advertiser.findById(advertiserId);
    if (!advertiser) {
      throw new Error("Advertiser not found.");
    }

    if (updates.name !== undefined) {
      advertiser.name = validatePlainText(updates.name, "Advertiser name");
    }
    if (updates.website !== undefined) {
      advertiser.website = updates.website ? updates.website.trim() : "";
    }
    if (updates.contactName !== undefined) {
      advertiser.contactName = updates.contactName ? validatePlainText(updates.contactName, "Contact name") : "";
    }
    if (updates.contactEmail !== undefined) {
      advertiser.contactEmail = updates.contactEmail ? updates.contactEmail.trim().toLowerCase() : "";
    }
    if (updates.status !== undefined) {
      advertiser.status = updates.status;
    }

    await advertiser.save();
    return advertiser;
  }

  async listAdvertisers({ status, search, page = 1, limit = 20 } = {}) {
    const query = {};
    if (status) query.status = status;
    if (search) {
      query.name = { $regex: search, $options: "i" };
    }

    const skip = (Math.max(1, page) - 1) * Math.max(1, limit);
    const [advertisers, total] = await Promise.all([
      Advertiser.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      Advertiser.countDocuments(query)
    ]);

    return {
      advertisers,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit))
      }
    };
  }

  async getAdvertiserById(advertiserId) {
    const advertiser = await Advertiser.findById(advertiserId);
    if (!advertiser) {
      throw new Error("Advertiser not found.");
    }
    return advertiser;
  }

  // =========================================================================
  // CAMPAIGN OPERATIONS
  // =========================================================================

  async createCampaign({
    advertiserId,
    name,
    startAt,
    endAt,
    placements = [],
    targeting = {},
    priority = 5,
    disclosureLabel = "Advertisement",
    pricingModel = "FLAT",
    rate = 0,
    currency = "PKR",
    notes = "",
    userId
  }) {
    const advertiser = await Advertiser.findById(advertiserId);
    if (!advertiser) {
      throw new Error("Advertiser not found.");
    }

    validateCampaignPayload({
      name,
      startAt,
      endAt,
      placements,
      priority,
      pricingModel
    });

    const campaign = new AdCampaign({
      advertiserId,
      name: validatePlainText(name, "Campaign name"),
      status: CAMPAIGN_STATUSES.DRAFT,
      startAt: new Date(startAt),
      endAt: new Date(endAt),
      placements,
      creativeIds: [],
      targeting: {
        categories: Array.isArray(targeting.categories) ? targeting.categories.map((c) => c.toLowerCase().trim()) : [],
        placements: Array.isArray(targeting.placements) ? targeting.placements : placements
      },
      priority: Number(priority) || 5,
      disclosureLabel: validatePlainText(disclosureLabel || "Advertisement", "Disclosure label"),
      pricingModel,
      rate: Number(rate) || 0,
      currency: currency || "PKR",
      notes: notes ? validatePlainText(notes, "Notes") : "",
      createdBy: userId
    });

    await campaign.save();
    return campaign;
  }

  async updateCampaign(campaignId, updates) {
    const campaign = await AdCampaign.findById(campaignId);
    if (!campaign) {
      throw new Error("Campaign not found.");
    }

    validateCampaignPayload({
      name: updates.name !== undefined ? updates.name : campaign.name,
      startAt: updates.startAt !== undefined ? updates.startAt : campaign.startAt,
      endAt: updates.endAt !== undefined ? updates.endAt : campaign.endAt,
      placements: updates.placements !== undefined ? updates.placements : campaign.placements,
      priority: updates.priority !== undefined ? updates.priority : campaign.priority,
      pricingModel: updates.pricingModel !== undefined ? updates.pricingModel : campaign.pricingModel
    });

    if (updates.name !== undefined) campaign.name = validatePlainText(updates.name, "Campaign name");
    if (updates.startAt !== undefined) campaign.startAt = new Date(updates.startAt);
    if (updates.endAt !== undefined) campaign.endAt = new Date(updates.endAt);
    if (updates.placements !== undefined) campaign.placements = updates.placements;
    if (updates.targeting !== undefined) {
      campaign.targeting = {
        categories: Array.isArray(updates.targeting.categories)
          ? updates.targeting.categories.map((c) => c.toLowerCase().trim())
          : campaign.targeting.categories,
        placements: Array.isArray(updates.targeting.placements)
          ? updates.targeting.placements
          : campaign.targeting.placements
      };
    }
    if (updates.priority !== undefined) campaign.priority = Number(updates.priority);
    if (updates.disclosureLabel !== undefined) {
      campaign.disclosureLabel = validatePlainText(updates.disclosureLabel, "Disclosure label");
    }
    if (updates.pricingModel !== undefined) campaign.pricingModel = updates.pricingModel;
    if (updates.rate !== undefined) campaign.rate = Number(updates.rate);
    if (updates.currency !== undefined) campaign.currency = updates.currency;
    if (updates.notes !== undefined) campaign.notes = validatePlainText(updates.notes, "Notes");
    if (updates.status !== undefined) campaign.status = updates.status;

    await campaign.save();
    return campaign;
  }

  async activateCampaign(campaignId) {
    const campaign = await AdCampaign.findById(campaignId);
    if (!campaign) {
      throw new Error("Campaign not found.");
    }

    const advertiser = await Advertiser.findById(campaign.advertiserId);
    if (!advertiser || advertiser.status !== ADVERTISER_STATUSES.ACTIVE) {
      throw new Error("Cannot activate campaign: Advertiser is inactive or suspended.");
    }

    const activeCreativesCount = await AdCreative.countDocuments({
      campaignId: campaign._id,
      status: CREATIVE_STATUSES.ACTIVE
    });

    if (activeCreativesCount === 0) {
      throw new Error("Cannot activate campaign: Campaign requires at least one active creative.");
    }

    campaign.status = CAMPAIGN_STATUSES.ACTIVE;
    await campaign.save();
    return campaign;
  }

  async pauseCampaign(campaignId) {
    const campaign = await AdCampaign.findById(campaignId);
    if (!campaign) {
      throw new Error("Campaign not found.");
    }
    campaign.status = CAMPAIGN_STATUSES.PAUSED;
    await campaign.save();
    return campaign;
  }

  async cancelCampaign(campaignId) {
    const campaign = await AdCampaign.findById(campaignId);
    if (!campaign) {
      throw new Error("Campaign not found.");
    }
    campaign.status = CAMPAIGN_STATUSES.CANCELLED;
    await campaign.save();
    return campaign;
  }

  async listCampaigns({ advertiserId, status, placement, page = 1, limit = 20 } = {}) {
    const query = {};
    if (advertiserId) query.advertiserId = advertiserId;
    if (status) query.status = status;
    if (placement) query.placements = placement;

    const skip = (Math.max(1, page) - 1) * Math.max(1, limit);
    const [campaigns, total] = await Promise.all([
      AdCampaign.find(query)
        .populate("advertiserId", "name slug status")
        .populate("creativeIds")
        .sort({ priority: -1, createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      AdCampaign.countDocuments(query)
    ]);

    return {
      campaigns,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit))
      }
    };
  }

  async getCampaignById(campaignId) {
    const campaign = await AdCampaign.findById(campaignId)
      .populate("advertiserId", "name slug status contactName contactEmail")
      .populate({
        path: "creativeIds",
        populate: { path: "mediaAssetId" }
      });

    if (!campaign) {
      throw new Error("Campaign not found.");
    }
    return campaign;
  }

  // =========================================================================
  // CREATIVE OPERATIONS
  // =========================================================================

  async createCreative({
    advertiserId,
    campaignId,
    type = "IMAGE",
    headline,
    body = "",
    destinationUrl,
    mediaAssetId,
    altText = "",
    dimensions = {}
  }) {
    const advertiser = await Advertiser.findById(advertiserId);
    if (!advertiser) {
      throw new Error("Advertiser not found.");
    }

    if (campaignId) {
      const campaign = await AdCampaign.findById(campaignId);
      if (!campaign) {
        throw new Error("Campaign not found.");
      }
    }

    validateCreativePayload({
      type,
      headline,
      body,
      destinationUrl,
      altText
    });

    if (mediaAssetId) {
      const media = await MediaAsset.findById(mediaAssetId);
      if (!media || media.status !== "ACTIVE") {
        throw new Error("Media asset not found or not active.");
      }
    }

    const creative = new AdCreative({
      advertiserId,
      campaignId,
      type,
      headline: validatePlainText(headline, "Headline"),
      body: body ? validatePlainText(body, "Body") : "",
      destinationUrl: destinationUrl.trim(),
      mediaAssetId: mediaAssetId || undefined,
      altText: altText ? validatePlainText(altText, "Alt text") : "",
      dimensions: {
        width: dimensions.width ? Number(dimensions.width) : undefined,
        height: dimensions.height ? Number(dimensions.height) : undefined,
        aspectRatio: dimensions.aspectRatio || undefined
      },
      status: CREATIVE_STATUSES.ACTIVE
    });

    await creative.save();

    if (campaignId) {
      await AdCampaign.findByIdAndUpdate(campaignId, {
        $addToSet: { creativeIds: creative._id }
      });
    }

    return creative;
  }

  async updateCreative(creativeId, updates) {
    const creative = await AdCreative.findById(creativeId);
    if (!creative) {
      throw new Error("Creative not found.");
    }

    validateCreativePayload({
      type: updates.type !== undefined ? updates.type : creative.type,
      headline: updates.headline !== undefined ? updates.headline : creative.headline,
      body: updates.body !== undefined ? updates.body : creative.body,
      destinationUrl: updates.destinationUrl !== undefined ? updates.destinationUrl : creative.destinationUrl,
      altText: updates.altText !== undefined ? updates.altText : creative.altText
    });

    if (updates.headline !== undefined) creative.headline = validatePlainText(updates.headline, "Headline");
    if (updates.body !== undefined) creative.body = updates.body ? validatePlainText(updates.body, "Body") : "";
    if (updates.destinationUrl !== undefined) creative.destinationUrl = updates.destinationUrl.trim();
    if (updates.type !== undefined) creative.type = updates.type;
    if (updates.altText !== undefined) creative.altText = updates.altText ? validatePlainText(updates.altText, "Alt text") : "";
    if (updates.status !== undefined) creative.status = updates.status;
    if (updates.mediaAssetId !== undefined) {
      if (updates.mediaAssetId) {
        const media = await MediaAsset.findById(updates.mediaAssetId);
        if (!media || media.status !== "ACTIVE") {
          throw new Error("Media asset not found or not active.");
        }
        creative.mediaAssetId = media._id;
      } else {
        creative.mediaAssetId = undefined;
      }
    }

    await creative.save();
    return creative;
  }

  async listCreativesByCampaign(campaignId) {
    return AdCreative.find({ campaignId })
      .populate("mediaAssetId")
      .sort({ createdAt: -1 });
  }
}

module.exports = new AdvertisingService();
