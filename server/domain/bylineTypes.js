// server/domain/bylineTypes.js

const BYLINE_TYPES = Object.freeze({
  CONTRIBUTOR: "contributor",
  ORGANIZATION: "organization"
});

const ALL_BYLINE_TYPES = Object.freeze(Object.values(BYLINE_TYPES));

const isValidBylineType = (type) => ALL_BYLINE_TYPES.includes(type);

module.exports = {
  BYLINE_TYPES,
  ALL_BYLINE_TYPES,
  isValidBylineType
};
