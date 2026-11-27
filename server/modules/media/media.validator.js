// server/modules/media/media.validator.js

const sharp = require("sharp");

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp"
]);

const DEFAULT_MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10MB per Part 7
const MAX_DIMENSION = 8000; // 8000x8000 max per Part 9

/**
 * Detect image MIME type using magic byte inspection.
 * Protects against MIME spoofing, polyglots, and executable payloads (Part 8).
 * @param {Buffer} buffer
 * @returns {string|null} Detected MIME type or null if unrecognized
 */
function detectMagicBytesMime(buffer) {
  if (!buffer || buffer.length < 12) {
    return null;
  }

  // Check JPEG: FF D8 FF
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
    return "image/jpeg";
  }

  // Check PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4E &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0D &&
    buffer[5] === 0x0A &&
    buffer[6] === 0x1A &&
    buffer[7] === 0x0A
  ) {
    return "image/png";
  }

  // Check WebP: RIFF (bytes 0..3) ... WEBP (bytes 8..11)
  const isRiff =
    buffer[0] === 0x52 && // R
    buffer[1] === 0x49 && // I
    buffer[2] === 0x46 && // F
    buffer[3] === 0x46;   // F

  const isWebp =
    buffer[8] === 0x57 &&  // W
    buffer[9] === 0x45 &&  // E
    buffer[10] === 0x42 && // B
    buffer[11] === 0x50;   // P

  if (isRiff && isWebp) {
    return "image/webp";
  }

  return null;
}

/**
 * Validate media buffer, MIME type, dimensions, and size.
 * @param {Object} options
 * @param {Buffer} options.buffer
 * @param {string} options.claimedMimeType
 * @param {string} [options.originalFilename]
 * @param {number} [options.maxSizeBytes]
 * @returns {Promise<{ mimeType: string, width: number, height: number, sizeBytes: number }>}
 */
async function validateMediaBuffer({
  buffer,
  claimedMimeType,
  originalFilename = "",
  maxSizeBytes = DEFAULT_MAX_SIZE_BYTES
}) {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    const error = new Error("No image data provided.");
    error.statusCode = 400;
    throw error;
  }

  // 1. File Size Validation (Part 7)
  if (buffer.length > maxSizeBytes) {
    const maxMB = Math.round(maxSizeBytes / (1024 * 1024));
    const error = new Error(`File size exceeds the allowed limit of ${maxMB}MB.`);
    error.statusCode = 400;
    throw error;
  }

  // 2. Reject SVG and disallowed extensions explicitly (Part 6 & 39)
  const lowerName = (originalFilename || "").toLowerCase();
  if (lowerName.endsWith(".svg") || claimedMimeType === "image/svg+xml") {
    const error = new Error("SVG uploads are disabled for security reasons.");
    error.statusCode = 400;
    throw error;
  }

  if (lowerName.endsWith(".gif") || claimedMimeType === "image/gif") {
    const error = new Error("GIF animation is not supported for reference documentary media.");
    error.statusCode = 400;
    throw error;
  }

  // 3. Claimed MIME Type Allowed Check
  const normalizedClaimed = (claimedMimeType || "").toLowerCase().trim();
  if (!ALLOWED_MIME_TYPES.has(normalizedClaimed)) {
    const error = new Error(
      `Unsupported file format '${claimedMimeType}'. Allowed formats: JPEG, PNG, WebP.`
    );
    error.statusCode = 400;
    throw error;
  }

  // 4. Magic-byte inspection & signature match (Part 8)
  const detectedMime = detectMagicBytesMime(buffer);
  if (!detectedMime) {
    const error = new Error("File content signature does not match any supported image format.");
    error.statusCode = 400;
    throw error;
  }

  if (detectedMime !== normalizedClaimed) {
    // Treat image/jpg as image/jpeg
    const isJpgMismatch =
      (detectedMime === "image/jpeg" && normalizedClaimed === "image/jpg") ||
      (detectedMime === "image/jpeg" && normalizedClaimed === "image/pjpeg");

    if (!isJpgMismatch) {
      const error = new Error(
        `File signature mismatch: Claimed '${claimedMimeType}' but detected '${detectedMime}'.`
      );
      error.statusCode = 400;
      throw error;
    }
  }

  // 5. Image Dimensions & Decompression Bomb Protection (Part 9)
  let metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch (err) {
    const error = new Error("Unable to parse or decode image data.");
    error.statusCode = 400;
    throw error;
  }

  const { width, height } = metadata;
  if (!width || !height) {
    const error = new Error("Invalid image: width and height could not be determined.");
    error.statusCode = 400;
    throw error;
  }

  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    const error = new Error(
      `Image dimensions (${width}x${height}) exceed the maximum allowable limit of ${MAX_DIMENSION}x${MAX_DIMENSION} pixels.`
    );
    error.statusCode = 400;
    throw error;
  }

  return {
    mimeType: detectedMime,
    width,
    height,
    sizeBytes: buffer.length
  };
}

module.exports = {
  ALLOWED_MIME_TYPES,
  DEFAULT_MAX_SIZE_BYTES,
  MAX_DIMENSION,
  detectMagicBytesMime,
  validateMediaBuffer
};
