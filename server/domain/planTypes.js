// server/domain/planTypes.js

const PLAN_TYPES = Object.freeze({
  PERSONAL: "PERSONAL",
  ORGANIZATION: "ORGANIZATION"
});

const ALL_PLAN_TYPES = Object.freeze(Object.values(PLAN_TYPES));

module.exports = {
  PLAN_TYPES,
  ALL_PLAN_TYPES
};
