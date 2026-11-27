// server/modules/media/storage/storageProvider.js

/**
 * StorageProvider base class defining the contract for media storage adapters.
 */
class StorageProvider {
  /**
   * Upload an asset buffer to the storage system.
   * @param {Object} options
   * @param {string} options.key - Unique storage key (path)
   * @param {Buffer} options.buffer - Raw file buffer
   * @param {string} options.mimeType - MIME content type
   * @param {boolean} [options.isPublic=true] - Whether file is publicly readable
   * @returns {Promise<{ key: string, url: string, sizeBytes: number }>}
   */
  async upload(options) {
    throw new Error("upload() must be implemented by storage provider subclass.");
  }

  /**
   * Delete an asset by its storage key.
   * @param {string} key
   * @returns {Promise<boolean>}
   */
  async delete(key) {
    throw new Error("delete() must be implemented by storage provider subclass.");
  }

  /**
   * Return the public URL for a given storage key.
   * @param {string} key
   * @returns {string}
   */
  getPublicUrl(key) {
    throw new Error("getPublicUrl() must be implemented by storage provider subclass.");
  }

  /**
   * Return a signed URL for a private key or signed upload.
   * @param {string} key
   * @param {number} [expiresInSeconds=3600]
   * @returns {Promise<string>}
   */
  async getSignedUrl(key, expiresInSeconds = 3600) {
    throw new Error("getSignedUrl() must be implemented by storage provider subclass.");
  }

  /**
   * Check whether an asset key exists in storage.
   * @param {string} key
   * @returns {Promise<boolean>}
   */
  async exists(key) {
    throw new Error("exists() must be implemented by storage provider subclass.");
  }
}

module.exports = StorageProvider;
