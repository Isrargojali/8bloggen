// server/domain/creativeTypes.js

const CREATIVE_TYPES = Object.freeze({
  IMAGE: "IMAGE",
  TEXT: "TEXT"
});

const ALL_CREATIVE_TYPES = Object.freeze(Object.values(CREATIVE_TYPES));

module.exports = {
  CREATIVE_TYPES,
  ALL_CREATIVE_TYPES
};
