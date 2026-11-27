// server/domain/mediaStatus.js

const MEDIA_STATUS = Object.freeze({
  ACTIVE: "ACTIVE",
  DELETED: "DELETED"
});

const ALL_MEDIA_STATUSES = Object.freeze(Object.values(MEDIA_STATUS));

module.exports = {
  MEDIA_STATUS,
  ALL_MEDIA_STATUSES
};
