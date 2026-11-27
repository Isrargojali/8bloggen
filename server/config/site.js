// server/config/site.js

/**
 * Authoritative Server Site & Technical SEO Configuration
 * Centralizes public brand identity, canonical domains, and default metadata.
 */
const CANONICAL_HOST = (process.env.SITE_URL || process.env.BASE_URL || "https://www.8bloggen.com").replace(/\/+$/, "");

module.exports = {
  SITE_NAME: "8bloggen",
  SITE_FULL_NAME: "8bloggen | Gilgit-Baltistan Reference",
  CANONICAL_HOST,
  DEFAULT_DESCRIPTION:
    "A sourced reference encyclopedia documenting the history, geography, culture, languages, food, and people of Gilgit-Baltistan with verified citations.",
  DEFAULT_OG_IMAGE: `${CANONICAL_HOST}/assets/logo.png`,
  PUBLISHER: {
    name: "8bloggen",
    url: CANONICAL_HOST,
    logo: `${CANONICAL_HOST}/assets/logo.png`
  },
  DEFAULT_ROBOTS: "index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1"
};
