// server/modules/media/storage/localStorageProvider.js

const StorageProvider = require("./storageProvider");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

class LocalStorageProvider extends StorageProvider {
  constructor(config = {}) {
    super();
    // Normalize to an absolute directory path
    this.baseDir = config.baseDir
      ? path.resolve(config.baseDir)
      : path.join(__dirname, "../../../media-dev");
    this.publicBaseUrl = (config.publicBaseUrl || "/media-dev").replace(/\/+$/, "");

    if (!fs.existsSync(this.baseDir)) {
      fs.mkdirSync(this.baseDir, { recursive: true });
    }
  }

  /**
   * Resolves a media key to an absolute filesystem path strictly contained within baseDir.
   * Defends against directory traversal, encoded traversal, null bytes, and symlink escapes.
   * 
   * @param {string} key - Media key (e.g. "media/articles/123/image.webp")
   * @returns {string} Fully resolved, validated absolute filesystem path
   */
  _resolveFilePath(key) {
    if (typeof key !== "string" || !key.trim()) {
      const err = new Error("Invalid media key: key must be a non-empty string.");
      err.code = "ERR_INVALID_KEY";
      throw err;
    }

    if (key.includes("\0")) {
      const err = new Error("Invalid media key: null byte injection detected.");
      err.code = "ERR_ILLEGAL_KEY";
      throw err;
    }

    let decodedKey = key;
    try {
      decodedKey = decodeURIComponent(key);
    } catch (e) {
      const err = new Error("Invalid media key: malformed URI encoding.");
      err.code = "ERR_ILLEGAL_KEY";
      throw err;
    }

    const resolvedBase = path.resolve(this.baseDir);
    // Strip leading slashes to prevent root-relative or drive-relative resolution
    const sanitizedKey = decodedKey.replace(/^([\\\/]+)/, "");
    const candidatePath = path.resolve(resolvedBase, sanitizedKey);

    const expectedPrefix = resolvedBase.endsWith(path.sep)
      ? resolvedBase
      : resolvedBase + path.sep;

    // Strict containment check: resolved path must reside within resolvedBase
    if (!candidatePath.startsWith(expectedPrefix) && candidatePath !== resolvedBase) {
      const err = new Error("Path traversal rejected: key resolves outside media root.");
      err.code = "ERR_PATH_TRAVERSAL";
      throw err;
    }

    // Symlink escape defense: if the candidate path or any existing parent is a symlink pointing outside
    if (fs.existsSync(candidatePath)) {
      try {
        const realCandidate = fs.realpathSync(candidatePath);
        const realBase = fs.realpathSync(resolvedBase);
        const realPrefix = realBase.endsWith(path.sep) ? realBase : realBase + path.sep;
        if (!realCandidate.startsWith(realPrefix) && realCandidate !== realBase) {
          const err = new Error("Symlink escape rejected: resolved file path points outside media root.");
          err.code = "ERR_SYMLINK_ESCAPE";
          throw err;
        }
      } catch (err) {
        if (err.code === "ERR_SYMLINK_ESCAPE") throw err;
      }
    }

    return candidatePath;
  }

  /**
   * Safely uploads a media buffer to disk using an atomic write pattern (temp file + rename).
   */
  async upload({ key, buffer, mimeType, isPublic = true }) {
    if (!Buffer.isBuffer(buffer)) {
      const err = new Error("Upload payload must be a valid Buffer.");
      err.code = "ERR_INVALID_BUFFER";
      throw err;
    }

    const filePath = this._resolveFilePath(key);
    const dir = path.dirname(filePath);

    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Atomic write pattern: write to temporary sibling file, then rename
    const randomSuffix = crypto.randomBytes(6).toString("hex");
    const tempFilePath = `${filePath}.tmp.${Date.now()}.${randomSuffix}`;

    try {
      await fs.promises.writeFile(tempFilePath, buffer);
      await fs.promises.rename(tempFilePath, filePath);
    } catch (writeErr) {
      // Clean up temp file on failure
      try {
        if (fs.existsSync(tempFilePath)) {
          await fs.promises.unlink(tempFilePath);
        }
      } catch (cleanupErr) {
        // Ignore secondary cleanup error
      }
      const err = new Error("Failed to write media asset to persistent storage.");
      err.code = "ERR_STORAGE_WRITE_FAILED";
      err.cause = writeErr.message;
      throw err;
    }

    return {
      key,
      url: this.getPublicUrl(key),
      sizeBytes: buffer.length
    };
  }

  /**
   * Deletes a file from persistent disk. Returns true if removed, false if not found.
   */
  async delete(key) {
    const filePath = this._resolveFilePath(key);
    try {
      await fs.promises.unlink(filePath);
      return true;
    } catch (err) {
      if (err.code === "ENOENT") {
        return false;
      }
      throw err;
    }
  }

  /**
   * Checks whether a media key exists on disk.
   */
  async exists(key) {
    try {
      const filePath = this._resolveFilePath(key);
      await fs.promises.access(filePath, fs.constants.F_OK);
      return true;
    } catch (err) {
      return false;
    }
  }

  /**
   * Generates the canonical public URL for a media asset.
   * Handles trailing slashes and prevents duplicate `/media/media/` path segments.
   */
  getPublicUrl(key) {
    if (typeof key !== "string" || !key.trim()) return "";
    const cleanKey = key.replace(/^\/+/, "").replace(/\\/g, "/");
    const base = (this.publicBaseUrl || "").replace(/\/+$/, "");

    if (!base) {
      return `/${cleanKey}`;
    }

    // If publicBaseUrl ends with /media and cleanKey begins with media/, avoid duplicate path segment
    if (base.endsWith("/media") && cleanKey.startsWith("media/")) {
      return `${base}/${cleanKey.slice(6)}`;
    }

    return `${base}/${cleanKey}`;
  }

  async getSignedUrl(key) {
    return this.getPublicUrl(key);
  }
}

module.exports = LocalStorageProvider;
