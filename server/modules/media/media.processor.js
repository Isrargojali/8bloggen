// server/modules/media/media.processor.js

const sharp = require("sharp");

/**
 * Responsive image variant definitions per Part 11 & 12
 */
const VARIANT_SPECS = {
  large: { maxWidth: 1600, quality: 85 },
  medium: { maxWidth: 900, quality: 85 },
  thumbnail: { maxWidth: 400, quality: 80 },
  og: { width: 1200, height: 630, fit: "cover", quality: 80 }
};

/**
 * Generate standard web variants from an image buffer using sharp.
 * @param {Buffer} inputBuffer
 * @param {Object} metadata - { width, height }
 * @returns {Promise<Object>} Map of variant keys to { buffer, width, height, sizeBytes, mimeType }
 */
async function processImageVariants(inputBuffer, metadata = {}) {
  const origWidth = metadata.width || 1200;
  const origHeight = metadata.height || 800;

  // 1. Process original into high-fidelity WebP
  const originalProcessedBuffer = await sharp(inputBuffer)
    .rotate() // Auto-orient based on EXIF
    .webp({ quality: 90 })
    .toBuffer();

  const origMeta = await sharp(originalProcessedBuffer).metadata();

  const results = {
    original: {
      buffer: originalProcessedBuffer,
      width: origMeta.width || origWidth,
      height: origMeta.height || origHeight,
      sizeBytes: originalProcessedBuffer.length,
      mimeType: "image/webp"
    }
  };

  // 2. Generate large variant (max width 1600)
  if (origWidth > 900) {
    const targetWidth = Math.min(origWidth, VARIANT_SPECS.large.maxWidth);
    const largeBuffer = await sharp(inputBuffer)
      .rotate()
      .resize({ width: targetWidth, withoutEnlargement: true })
      .webp({ quality: VARIANT_SPECS.large.quality })
      .toBuffer();

    const largeMeta = await sharp(largeBuffer).metadata();
    results.large = {
      buffer: largeBuffer,
      width: largeMeta.width,
      height: largeMeta.height,
      sizeBytes: largeBuffer.length,
      mimeType: "image/webp"
    };
  } else {
    // Re-use original if small enough
    results.large = { ...results.original };
  }

  // 3. Generate medium variant (max width 900)
  if (origWidth > 400) {
    const targetWidth = Math.min(origWidth, VARIANT_SPECS.medium.maxWidth);
    const mediumBuffer = await sharp(inputBuffer)
      .rotate()
      .resize({ width: targetWidth, withoutEnlargement: true })
      .webp({ quality: VARIANT_SPECS.medium.quality })
      .toBuffer();

    const mediumMeta = await sharp(mediumBuffer).metadata();
    results.medium = {
      buffer: mediumBuffer,
      width: mediumMeta.width,
      height: mediumMeta.height,
      sizeBytes: mediumBuffer.length,
      mimeType: "image/webp"
    };
  } else {
    results.medium = { ...results.original };
  }

  // 4. Generate thumbnail variant (max width 400)
  const thumbBuffer = await sharp(inputBuffer)
    .rotate()
    .resize({ width: VARIANT_SPECS.thumbnail.maxWidth, withoutEnlargement: true })
    .webp({ quality: VARIANT_SPECS.thumbnail.quality })
    .toBuffer();

  const thumbMeta = await sharp(thumbBuffer).metadata();
  results.thumbnail = {
    buffer: thumbBuffer,
    width: thumbMeta.width,
    height: thumbMeta.height,
    sizeBytes: thumbBuffer.length,
    mimeType: "image/webp"
  };

  // 5. Generate OpenGraph (1200x630 cover crop)
  const ogBuffer = await sharp(inputBuffer)
    .rotate()
    .resize({
      width: VARIANT_SPECS.og.width,
      height: VARIANT_SPECS.og.height,
      fit: "cover",
      position: "centre"
    })
    .webp({ quality: VARIANT_SPECS.og.quality })
    .toBuffer();

  results.og = {
    buffer: ogBuffer,
    width: VARIANT_SPECS.og.width,
    height: VARIANT_SPECS.og.height,
    sizeBytes: ogBuffer.length,
    mimeType: "image/webp"
  };

  return results;
}

module.exports = {
  VARIANT_SPECS,
  processImageVariants
};
