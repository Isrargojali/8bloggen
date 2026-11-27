// server/modules/media/storage/index.js

const R2StorageProvider = require("./r2StorageProvider");
const LocalStorageProvider = require("./localStorageProvider");
const MemoryStorageProvider = require("./memoryStorageProvider");
const path = require("path");

let instance = null;

function getStorageProvider(overrideProvider = null) {
  if (overrideProvider) {
    return overrideProvider;
  }

  if (instance) {
    return instance;
  }

  const providerType = (process.env.MEDIA_STORAGE_PROVIDER || (process.env.NODE_ENV === "test" ? "memory" : "local")).toLowerCase();

  if (providerType === "r2") {
    // Validate required R2 environment variables per Part 21
    if (!process.env.R2_BUCKET_NAME || !process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("MEDIA_STORAGE_PROVIDER is 'r2' but required R2 credentials are missing.");
      }
      console.warn("⚠️ R2 credentials incomplete, falling back to local storage adapter for non-production.");
      instance = new LocalStorageProvider();
      return instance;
    }
    instance = new R2StorageProvider();
    return instance;
  }

  if (providerType === "vps-disk") {
    const storagePath = process.env.LOCAL_MEDIA_PATH;
    const publicBaseUrl = process.env.LOCAL_MEDIA_PUBLIC_URL;

    if (process.env.NODE_ENV === "production") {
      if (!storagePath) {
        throw new Error("MEDIA_STORAGE_PROVIDER is 'vps-disk' but LOCAL_MEDIA_PATH is not configured.");
      }
      if (!path.isAbsolute(storagePath)) {
        throw new Error("MEDIA_STORAGE_PROVIDER is 'vps-disk' but LOCAL_MEDIA_PATH is not an absolute path.");
      }
      if (!publicBaseUrl) {
        throw new Error("MEDIA_STORAGE_PROVIDER is 'vps-disk' but LOCAL_MEDIA_PUBLIC_URL is not configured.");
      }
    }

    instance = new LocalStorageProvider({
      baseDir: storagePath ? path.resolve(storagePath) : path.join(__dirname, "../../../media-dev"),
      publicBaseUrl: publicBaseUrl || "/media"
    });
    return instance;
  }

  if (providerType === "memory") {
    instance = new MemoryStorageProvider();
    return instance;
  }

  const storagePath = process.env.LOCAL_MEDIA_PATH;
  const publicBaseUrl = process.env.LOCAL_MEDIA_PUBLIC_URL;
  instance = new LocalStorageProvider({
    baseDir: storagePath ? path.resolve(storagePath) : path.join(__dirname, "../../../media-dev"),
    publicBaseUrl: publicBaseUrl || "/media-dev"
  });
  return instance;
}

function setStorageProvider(customProvider) {
  instance = customProvider;
}

function resetStorageProvider() {
  instance = null;
}

module.exports = {
  getStorageProvider,
  setStorageProvider,
  resetStorageProvider,
  R2StorageProvider,
  LocalStorageProvider,
  MemoryStorageProvider
};
