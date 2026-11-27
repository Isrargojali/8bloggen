// server/domain/pricingModels.js

const PRICING_MODELS = Object.freeze({
  FLAT: "FLAT",
  CPM: "CPM",
  CPC: "CPC"
});

const ALL_PRICING_MODELS = Object.freeze(Object.values(PRICING_MODELS));

module.exports = {
  PRICING_MODELS,
  ALL_PRICING_MODELS
};
