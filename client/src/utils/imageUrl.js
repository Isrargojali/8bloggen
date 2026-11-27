// client/src/utils/imageUrl.js

/**
 * Normalizes and resolves image URLs, paths, or media keys to accessible browser URLs.
 *
 * Supported inputs:
 * 1. Absolute URLs (http://, https://, data:, blob:) -> returned unchanged
 * 2. Root-relative paths (/media-dev/..., /media/..., /uploads/..., /assets/...) -> returned unchanged
 * 3. Legacy bare filenames (e.g. "1730000000-image.jpg") -> resolved to "/uploads/<filename>"
 * 4. Empty / null / undefined -> returns fallback
 *
 * @param {string|null|undefined} src - Raw image path, URL, or filename
 * @param {string|null} fallback - Fallback URL if src is missing or empty
 * @returns {string|null} Resolved image URL
 */
export function resolveImageUrl(src, fallback = null) {
  if (!src || typeof src !== "string") return fallback;
  const trimmed = src.trim();
  if (!trimmed) return fallback;

  // Fully qualified URL or data/blob scheme
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }

  // Already an absolute origin path
  if (trimmed.startsWith("/")) {
    return trimmed;
  }

  // Legacy bare filename uploaded to /uploads
  return `/uploads/${trimmed}`;
}

/**
 * Safely extracts and resolves the best image URL from an article coverImage
 * which can be a URL string, a MediaAsset object, or nested variants.
 *
 * @param {object|string|null|undefined} coverImage
 * @param {boolean} preferThumbnail - Whether to prioritize the thumbnail variant
 * @returns {string|null}
 */
export function getCoverImageUrl(coverImage, preferThumbnail = false) {
  if (!coverImage) return null;
  if (typeof coverImage === "string") {
    return resolveImageUrl(coverImage);
  }

  if (typeof coverImage === "object") {
    if (preferThumbnail) {
      const thumb =
        coverImage.thumbnailUrl ||
        coverImage.variants?.thumbnail?.url ||
        coverImage.url ||
        coverImage.variants?.large?.url ||
        coverImage.publicUrl;
      if (thumb) return resolveImageUrl(thumb);
    }

    const large =
      coverImage.url ||
      coverImage.variants?.large?.url ||
      coverImage.publicUrl ||
      coverImage.thumbnailUrl ||
      coverImage.variants?.thumbnail?.url;
    if (large) return resolveImageUrl(large);
  }

  return null;
}

export default resolveImageUrl;
