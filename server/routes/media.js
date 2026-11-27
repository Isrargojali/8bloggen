// server/routes/media.js

const express = require("express");
const router = express.Router();
const multer = require("multer");
const authMiddleware = require("../middleware/authMiddleware");
const mediaService = require("../modules/media/media.service");

// Configure Multer for in-memory buffer storage (up to 15MB limit before service-level check)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024
  }
});

/**
 * POST /api/media - Upload and process a new media asset (Part 17 & 18)
 */
router.post("/", authMiddleware, upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No image file provided in 'file' field." });
    }

    const {
      organizationId,
      usageType,
      altText,
      caption,
      credit,
      rights,
      isDecorative
    } = req.body;

    let parsedRights = {};
    if (rights) {
      try {
        parsedRights = typeof rights === "string" ? JSON.parse(rights) : rights;
      } catch (e) {
        parsedRights = {};
      }
    }
    if (req.body.licenseType) {
      parsedRights.licenseType = req.body.licenseType;
    }
    if (req.body.copyrightHolder) {
      parsedRights.copyrightHolder = req.body.copyrightHolder;
    }
    if (req.body.licenseUrl) {
      parsedRights.licenseUrl = req.body.licenseUrl;
    }
    if (req.body.sourceUrl) {
      parsedRights.sourceUrl = req.body.sourceUrl;
    }

    const asset = await mediaService.uploadMedia({
      file: req.file,
      userId: req.user.id || req.user._id,
      organizationId: organizationId || null,
      usageType: usageType || undefined,
      altText: altText || "",
      caption: caption || "",
      credit: credit || "",
      rights: parsedRights,
      isDecorative: isDecorative === "true" || isDecorative === true
    });

    res.status(201).json({
      message: "Media asset uploaded and processed successfully.",
      asset
    });
  } catch (err) {
    console.error("Media upload error:", err);
    if (err.code && err.code.startsWith("PLAN_")) {
      return res.status(err.statusCode || 403).json({
        error: {
          code: err.code,
          message: err.message,
          limit: err.limit,
          used: err.used
        }
      });
    }
    res.status(err.statusCode || 500).json({
      error: err.message || "Failed to process media upload."
    });
  }
});

/**
 * GET /api/media/mine - List media assets for authenticated user or organization (Part 17)
 */
router.get("/mine", authMiddleware, async (req, res) => {
  try {
    const { organizationId, usageType, page, pageSize } = req.query;

    const data = await mediaService.listMedia({
      user: req.user,
      organizationId: organizationId || null,
      usageType: usageType || null,
      page: page ? parseInt(page, 10) : 1,
      pageSize: pageSize ? parseInt(pageSize, 10) : 20
    });

    res.json(data);
  } catch (err) {
    console.error("List media error:", err);
    res.status(err.statusCode || 500).json({
      error: err.message || "Failed to retrieve media library."
    });
  }
});

/**
 * GET /api/media/metrics - Aggregate storage usage and count metrics (Part 41 & 42)
 */
router.get("/metrics", authMiddleware, async (req, res) => {
  try {
    const { organizationId } = req.query;

    const metrics = await mediaService.getMediaUsageMetrics({
      userId: req.user.id || req.user._id,
      organizationId: organizationId || null
    });

    res.json(metrics);
  } catch (err) {
    console.error("Media metrics error:", err);
    res.status(err.statusCode || 500).json({
      error: err.message || "Failed to calculate media usage metrics."
    });
  }
});

/**
 * GET /api/media/:id - Retrieve single media asset metadata
 */
router.get("/:id", authMiddleware, async (req, res) => {
  try {
    const asset = await mediaService.getMediaById(req.params.id);
    res.json({ asset });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message || "Failed to fetch media asset."
    });
  }
});

/**
 * PATCH /api/media/:id - Update metadata (altText, caption, credit, rights)
 */
router.patch("/:id", authMiddleware, async (req, res) => {
  try {
    const asset = await mediaService.updateMediaMetadata(req.params.id, req.body, req.user);
    res.json({
      message: "Media metadata updated successfully.",
      asset
    });
  } catch (err) {
    console.error("Update media metadata error:", err);
    res.status(err.statusCode || 500).json({
      error: err.message || "Failed to update media metadata."
    });
  }
});

/**
 * DELETE /api/media/:id - Soft-delete media asset with publish integrity check (Part 30, 31, 32, 33)
 */
router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const result = await mediaService.softDeleteMedia(req.params.id, req.user);
    res.json(result);
  } catch (err) {
    console.error("Delete media error:", err);
    res.status(err.statusCode || 500).json({
      error: err.message || "Failed to delete media asset."
    });
  }
});

module.exports = router;
