// server/modules/media/storage/memoryStorageProvider.js

const StorageProvider = require("./storageProvider");

class MemoryStorageProvider extends StorageProvider {
  constructor() {
    super();
    this.files = new Map();
  }

  async upload({ key, buffer, mimeType }) {
    this.files.set(key, {
      buffer,
      mimeType,
      sizeBytes: buffer.length
    });

    return {
      key,
      url: this.getPublicUrl(key),
      sizeBytes: buffer.length
    };
  }

  async delete(key) {
    return this.files.delete(key);
  }

  getPublicUrl(key) {
    const cleanKey = key.replace(/^\/+/, "");
    return `https://media.test.8bloggen.com/${cleanKey}`;
  }

  async exists(key) {
    return this.files.has(key);
  }

  async getSignedUrl(key) {
    return this.getPublicUrl(key);
  }

  clear() {
    this.files.clear();
  }
}

module.exports = MemoryStorageProvider;
