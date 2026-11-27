// server/services/slugService.js

/**
 * Normalize an arbitrary title or string into a URL-safe lowercase slug.
 * 
 * @param {string} text - Title to slugify
 * @returns {string} - Clean normalized slug
 */
function normalizeSlug(text) {
  if (!text || typeof text !== "string") {
    return `article-${Date.now()}`;
  }

  const normalized = text
    .toLowerCase()
    .trim()
    // Replace accented/special characters
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    // Replace non-alphanumeric characters with hyphens
    .replace(/[^a-z0-9]+/g, "-")
    // Collapse consecutive hyphens
    .replace(/-+/g, "-")
    // Remove leading and trailing hyphens
    .replace(/^-+|-+$/g, "");

  return normalized || `article-${Date.now()}`;
}

/**
 * Generate a unique slug by checking an existence resolver.
 * 
 * @param {string} title - Title string
 * @param {Function} existsFn - async function(slug) => boolean
 * @returns {Promise<string>} - Guaranteed unique slug
 */
async function generateUniqueSlug(title, existsFn) {
  const baseSlug = normalizeSlug(title);

  if (typeof existsFn !== "function") {
    return baseSlug;
  }

  const baseExists = await existsFn(baseSlug);
  if (!baseExists) {
    return baseSlug;
  }

  let counter = 2;
  while (counter < 1000) {
    const candidate = `${baseSlug}-${counter}`;
    const candidateExists = await existsFn(candidate);
    if (!candidateExists) {
      return candidate;
    }
    counter += 1;
  }

  // Fallback for extreme collision cases
  return `${baseSlug}-${Date.now()}`;
}

module.exports = {
  normalizeSlug,
  generateUniqueSlug
};
