// server/domain/sourceTypes.js

const SOURCE_TYPES = Object.freeze({
  WEB: "web",
  ORAL: "oral"
});

const ALL_SOURCE_TYPES = Object.freeze(Object.values(SOURCE_TYPES));

const isValidSourceType = (type) => ALL_SOURCE_TYPES.includes(type);

module.exports = {
  SOURCE_TYPES,
  ALL_SOURCE_TYPES,
  isValidSourceType
};
