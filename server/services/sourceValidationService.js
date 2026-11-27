// server/services/sourceValidationService.js

const { SOURCE_TYPES } = require("../domain/sourceTypes");

/**
 * Validate an array of versioned sources.
 * 
 * @param {Array} sources - Array of source objects
 * @param {Object} options - Validation options (e.g. requireMinimum: false for drafts)
 * @returns {Object} { valid: boolean, errors: Array<{ code, sourceId, message }> }
 */
function validateArticleSources(sources = [], options = {}) {
  const { requireMinimum = false, minCount = 2 } = options;
  const errors = [];

  if (!Array.isArray(sources)) {
    return {
      valid: false,
      errors: [
        {
          code: "INVALID_SOURCES_FORMAT",
          message: "Sources must be provided as an array."
        }
      ]
    };
  }

  // 1. Minimum count check (required for submission/publication)
  if (requireMinimum && sources.length < minCount) {
    errors.push({
      code: "MINIMUM_SOURCES_NOT_MET",
      message: `At least ${minCount} verified sources are required for submission. Found ${sources.length}.`
    });
  }

  const seenUrls = new Set();

  // 2. Validate individual sources
  sources.forEach((source, index) => {
    const sourceId = source.sourceId || `source-${index}`;

    if (!source.type || ![SOURCE_TYPES.WEB, SOURCE_TYPES.ORAL].includes(source.type)) {
      errors.push({
        code: "INVALID_SOURCE_TYPE",
        sourceId,
        message: `Source must have a valid type ('${SOURCE_TYPES.WEB}' or '${SOURCE_TYPES.ORAL}').`
      });
      return;
    }

    if (source.type === SOURCE_TYPES.WEB) {
      // Web source validations
      if (!source.title || !source.title.trim()) {
        errors.push({
          code: "SOURCE_TITLE_REQUIRED",
          sourceId,
          message: "Web sources require a descriptive title or publication name."
        });
      }

      if (!source.url || !source.url.trim()) {
        errors.push({
          code: "SOURCE_URL_REQUIRED",
          sourceId,
          message: "A web source requires a URL."
        });
      } else {
        const rawUrl = source.url.trim();
        let parsedUrl;
        try {
          parsedUrl = new URL(rawUrl);
          if (!["http:", "https:"].includes(parsedUrl.protocol)) {
            errors.push({
              code: "SOURCE_URL_INVALID_PROTOCOL",
              sourceId,
              message: "Source URL must begin with http:// or https://."
            });
          }
        } catch {
          errors.push({
            code: "SOURCE_URL_INVALID",
            sourceId,
            message: "Source URL is not a valid web address."
          });
        }

        if (parsedUrl) {
          // Normalize URL for duplicate detection (strip hash and trailing slash)
          const normalized = `${parsedUrl.origin}${parsedUrl.pathname.replace(/\/+$/, "")}${parsedUrl.search}`.toLowerCase();
          if (seenUrls.has(normalized)) {
            errors.push({
              code: "DUPLICATE_SOURCE_URL",
              sourceId,
              message: `Duplicate web source URL detected: ${rawUrl}`
            });
          } else {
            seenUrls.add(normalized);
          }
        }
      }
    } else if (source.type === SOURCE_TYPES.ORAL) {
      // Oral source validations
      if (!source.personName || !source.personName.trim()) {
        errors.push({
          code: "ORAL_PERSON_NAME_REQUIRED",
          sourceId,
          message: "An oral source requires the informant's or elder's name."
        });
      }

      if (!source.role || !source.role.trim()) {
        errors.push({
          code: "ORAL_ROLE_REQUIRED",
          sourceId,
          message: "An oral source requires the person's community role, elder status, or custodian position."
        });
      }
    }
  });

  return {
    valid: errors.length === 0,
    errors
  };
}

module.exports = {
  validateArticleSources
};
