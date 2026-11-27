// server/domain/subscriptionStatuses.js

const SUBSCRIPTION_STATUSES = Object.freeze({
  ACTIVE: "ACTIVE",
  CANCELLED: "CANCELLED",
  PAST_DUE: "PAST_DUE",
  EXPIRED: "EXPIRED",
  TRIALING: "TRIALING"
});

const ALL_SUBSCRIPTION_STATUSES = Object.freeze(Object.values(SUBSCRIPTION_STATUSES));

module.exports = {
  SUBSCRIPTION_STATUSES,
  ALL_SUBSCRIPTION_STATUSES
};
