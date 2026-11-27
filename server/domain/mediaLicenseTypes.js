// server/domain/mediaLicenseTypes.js

const MEDIA_LICENSE_TYPES = Object.freeze({
  OWNED: "OWNED",
  PERMISSION_GRANTED: "PERMISSION_GRANTED",
  CC_BY: "CC_BY",
  CC_BY_SA: "CC_BY_SA",
  CC0: "CC0",
  PUBLIC_DOMAIN: "PUBLIC_DOMAIN",
  UNKNOWN: "UNKNOWN"
});

const ALL_MEDIA_LICENSE_TYPES = Object.freeze(Object.values(MEDIA_LICENSE_TYPES));

module.exports = {
  MEDIA_LICENSE_TYPES,
  ALL_MEDIA_LICENSE_TYPES
};
