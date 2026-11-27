// server/tests/phase10_18.test.js

process.env.NODE_ENV = "test";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const os = require("os");
const request = require("supertest");
const sharp = require("sharp");

const { validateEnv } = require("../config/env");
const LocalStorageProvider = require("../modules/media/storage/localStorageProvider");
const { getStorageProvider, resetStorageProvider, setStorageProvider } = require("../modules/media/storage");
const { MediaService } = require("../modules/media/media.service");
const MediaAsset = require("../models/MediaAsset");
const app = require("../index");

// Helper to create a unique temporary media directory for test isolation
function createTempMediaDir() {
  const dir = path.join(os.tmpdir(), `8bloggen-media-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// Helper to recursively remove a temporary directory
function cleanTempMediaDir(dir) {
  try {
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  } catch (e) {
    // Ignore cleanup errors on busy files in Windows
  }
}

// Helper to create a valid test image buffer
async function createTestImageBuffer(width = 120, height = 120) {
  return sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 54, g: 120, b: 240, alpha: 1 }
    }
  })
    .png()
    .toBuffer();
}

test("Phase 10.18 — Persistent Hostinger VPS Media Storage Implementation & Security", async (t) => {

  // ---------------------------------------------------------------------------
  // 1. Environment Configuration Validation (vps-disk)
  // ---------------------------------------------------------------------------
  await t.test("1. Environment Configuration Validation (vps-disk)", () => {
    // 1.1 In production, missing MEDIA_STORAGE_PROVIDER fails
    const resMissing = validateEnv({
      NODE_ENV: "production",
      MONGO_URI: "mongodb://localhost:27017/8bloggen",
      JWT_SECRET: "strong-secret-key-at-least-32-chars-long",
      SITE_URL: "https://www.8bloggen.com"
    });
    assert.strictEqual(resMissing.isValid, false);
    assert.ok(resMissing.errors.some(e => e.includes("MEDIA_STORAGE_PROVIDER must be explicitly configured")));

    // 1.2 In production, MEDIA_STORAGE_PROVIDER=local fails
    const resLocalProd = validateEnv({
      NODE_ENV: "production",
      MONGO_URI: "mongodb://localhost:27017/8bloggen",
      JWT_SECRET: "strong-secret-key-at-least-32-chars-long",
      SITE_URL: "https://www.8bloggen.com",
      MEDIA_STORAGE_PROVIDER: "local"
    });
    assert.strictEqual(resLocalProd.isValid, false);
    assert.ok(resLocalProd.errors.some(e => e.includes("cannot be 'local' in production")));

    // 1.3 In production, MEDIA_STORAGE_PROVIDER=memory fails
    const resMemoryProd = validateEnv({
      NODE_ENV: "production",
      MONGO_URI: "mongodb://localhost:27017/8bloggen",
      JWT_SECRET: "strong-secret-key-at-least-32-chars-long",
      SITE_URL: "https://www.8bloggen.com",
      MEDIA_STORAGE_PROVIDER: "memory"
    });
    assert.strictEqual(resMemoryProd.isValid, false);
    assert.ok(resMemoryProd.errors.some(e => e.includes("cannot be 'memory' in production")));

    // 1.4 In production, vps-disk missing LOCAL_MEDIA_PATH fails
    const resNoPath = validateEnv({
      NODE_ENV: "production",
      MONGO_URI: "mongodb://localhost:27017/8bloggen",
      JWT_SECRET: "strong-secret-key-at-least-32-chars-long",
      SITE_URL: "https://www.8bloggen.com",
      MEDIA_STORAGE_PROVIDER: "vps-disk",
      LOCAL_MEDIA_PUBLIC_URL: "https://www.8bloggen.com/media"
    });
    assert.strictEqual(resNoPath.isValid, false);
    assert.ok(resNoPath.errors.some(e => e.includes("LOCAL_MEDIA_PATH is required in production")));

    // 1.5 In production, vps-disk with relative LOCAL_MEDIA_PATH fails
    const resRelPath = validateEnv({
      NODE_ENV: "production",
      MONGO_URI: "mongodb://localhost:27017/8bloggen",
      JWT_SECRET: "strong-secret-key-at-least-32-chars-long",
      SITE_URL: "https://www.8bloggen.com",
      MEDIA_STORAGE_PROVIDER: "vps-disk",
      LOCAL_MEDIA_PATH: "relative/uploads/folder",
      LOCAL_MEDIA_PUBLIC_URL: "https://www.8bloggen.com/media"
    });
    assert.strictEqual(resRelPath.isValid, false);
    assert.ok(resRelPath.errors.some(e => e.includes("must be a valid absolute filesystem path")));

    // 1.6 In production, vps-disk missing LOCAL_MEDIA_PUBLIC_URL fails
    const dummyAbsPath = path.resolve(os.tmpdir(), "vps-media");
    const resNoUrl = validateEnv({
      NODE_ENV: "production",
      MONGO_URI: "mongodb://localhost:27017/8bloggen",
      JWT_SECRET: "strong-secret-key-at-least-32-chars-long",
      SITE_URL: "https://www.8bloggen.com",
      MEDIA_STORAGE_PROVIDER: "vps-disk",
      LOCAL_MEDIA_PATH: dummyAbsPath
    });
    assert.strictEqual(resNoUrl.isValid, false);
    assert.ok(resNoUrl.errors.some(e => e.includes("LOCAL_MEDIA_PUBLIC_URL is required in production")));

    // 1.7 In production, vps-disk with malformed LOCAL_MEDIA_PUBLIC_URL fails
    const resBadUrl = validateEnv({
      NODE_ENV: "production",
      MONGO_URI: "mongodb://localhost:27017/8bloggen",
      JWT_SECRET: "strong-secret-key-at-least-32-chars-long",
      SITE_URL: "https://www.8bloggen.com",
      MEDIA_STORAGE_PROVIDER: "vps-disk",
      LOCAL_MEDIA_PATH: dummyAbsPath,
      LOCAL_MEDIA_PUBLIC_URL: "not-a-valid-url-or-path"
    });
    assert.strictEqual(resBadUrl.isValid, false);
    assert.ok(resBadUrl.errors.some(e => e.includes("LOCAL_MEDIA_PUBLIC_URL 'not-a-valid-url-or-path' is malformed")));

    // 1.8 In production, vps-disk with valid absolute path and public URL succeeds
    const resValidProd = validateEnv({
      NODE_ENV: "production",
      MONGO_URI: "mongodb://localhost:27017/8bloggen",
      JWT_SECRET: "strong-secret-key-at-least-32-chars-long",
      SITE_URL: "https://www.8bloggen.com",
      MEDIA_STORAGE_PROVIDER: "vps-disk",
      LOCAL_MEDIA_PATH: dummyAbsPath,
      LOCAL_MEDIA_PUBLIC_URL: "https://www.8bloggen.com/media"
    });
    assert.strictEqual(resValidProd.isValid, true);
    assert.strictEqual(resValidProd.config.media.provider, "vps-disk");
    assert.strictEqual(resValidProd.config.media.vpsDisk.storagePath, dummyAbsPath);
    assert.strictEqual(resValidProd.config.media.vpsDisk.publicBaseUrl, "https://www.8bloggen.com/media");

    // 1.9 In development, vps-disk works with defaults
    const resDev = validateEnv({
      NODE_ENV: "development",
      MONGO_URI: "mongodb://localhost:27017/8bloggen",
      JWT_SECRET: "strong-secret-key-at-least-32-chars-long",
      SITE_URL: "http://localhost:5000",
      MEDIA_STORAGE_PROVIDER: "vps-disk"
    });
    assert.strictEqual(resDev.isValid, true);
    assert.strictEqual(resDev.config.media.provider, "vps-disk");
  });

  // ---------------------------------------------------------------------------
  // 2. Storage Provider Selection & Isolation (getStorageProvider)
  // ---------------------------------------------------------------------------
  await t.test("2. Storage Provider Factory Selection & Isolation", () => {
    const originalEnv = { ...process.env };

    try {
      // 2.1 Returns LocalStorageProvider instance configured with LOCAL_MEDIA_PATH
      const tempPath = createTempMediaDir();
      process.env.MEDIA_STORAGE_PROVIDER = "vps-disk";
      process.env.LOCAL_MEDIA_PATH = tempPath;
      process.env.LOCAL_MEDIA_PUBLIC_URL = "https://www.8bloggen.com/media";

      resetStorageProvider();
      const provider = getStorageProvider();
      assert.ok(provider instanceof LocalStorageProvider);
      assert.strictEqual(provider.baseDir, tempPath);
      assert.strictEqual(provider.publicBaseUrl, "https://www.8bloggen.com/media");

      cleanTempMediaDir(tempPath);

      // 2.2 In production, throws error if LOCAL_MEDIA_PATH is missing
      process.env.NODE_ENV = "production";
      delete process.env.LOCAL_MEDIA_PATH;
      resetStorageProvider();
      assert.throws(() => {
        getStorageProvider();
      }, /MEDIA_STORAGE_PROVIDER is 'vps-disk' but LOCAL_MEDIA_PATH is not configured/);

      // 2.3 Preserves memory provider in test environment
      process.env.NODE_ENV = "test";
      process.env.MEDIA_STORAGE_PROVIDER = "memory";
      resetStorageProvider();
      const memProvider = getStorageProvider();
      assert.strictEqual(memProvider.constructor.name, "MemoryStorageProvider");

      // 2.4 Honors resetStorageProvider and custom override
      const mockCustomProvider = { custom: true };
      setStorageProvider(mockCustomProvider);
      assert.strictEqual(getStorageProvider(), mockCustomProvider);
      resetStorageProvider();
    } finally {
      process.env = originalEnv;
      resetStorageProvider();
    }
  });

  // ---------------------------------------------------------------------------
  // 3. Filesystem Security & Path Traversal Protections
  // ---------------------------------------------------------------------------
  await t.test("3. Filesystem Security & Traversal Protections", async () => {
    const tempDir = createTempMediaDir();
    const provider = new LocalStorageProvider({
      baseDir: tempDir,
      publicBaseUrl: "/media"
    });

    try {
      // 3.1 Rejects empty, whitespace, and non-string keys
      assert.throws(() => provider._resolveFilePath(""), { code: "ERR_INVALID_KEY" });
      assert.throws(() => provider._resolveFilePath("   "), { code: "ERR_INVALID_KEY" });
      assert.throws(() => provider._resolveFilePath(null), { code: "ERR_INVALID_KEY" });
      assert.throws(() => provider._resolveFilePath(123), { code: "ERR_INVALID_KEY" });

      // 3.2 Rejects null byte injection
      assert.throws(() => provider._resolveFilePath("media/test.png\0.php"), { code: "ERR_ILLEGAL_KEY" });

      // 3.3 Rejects malformed URI components
      assert.throws(() => provider._resolveFilePath("media/%E0%A4%A"), { code: "ERR_ILLEGAL_KEY" });

      // 3.4 Rejects parent directory traversal
      assert.throws(() => provider._resolveFilePath("../../etc/passwd"), { code: "ERR_PATH_TRAVERSAL" });
      assert.throws(() => provider._resolveFilePath("../../../outside.txt"), { code: "ERR_PATH_TRAVERSAL" });

      // 3.5 Rejects nested directory traversal
      assert.throws(() => provider._resolveFilePath("media/articles/../../../../etc/passwd"), { code: "ERR_PATH_TRAVERSAL" });

      // 3.6 Rejects URL-encoded directory traversal
      assert.throws(() => provider._resolveFilePath("%2e%2e%2f%2e%2e%2foutside.txt"), { code: "ERR_PATH_TRAVERSAL" });
      assert.throws(() => provider._resolveFilePath("media%2f%2e%2e%2f%2e%2e%2foutside.txt"), { code: "ERR_PATH_TRAVERSAL" });

      // 3.7 Absolute path injection is confined or rejected
      const resolvedFromLeadingSlash = provider._resolveFilePath("/articles/test.webp");
      assert.ok(resolvedFromLeadingSlash.startsWith(path.resolve(tempDir)));

      // 3.8 Normal valid keys resolve cleanly inside baseDir
      const validPath = provider._resolveFilePath("media/articles/user123/2026/10/photo.webp");
      assert.ok(validPath.startsWith(path.resolve(tempDir)));
      assert.ok(validPath.endsWith(path.join("media", "articles", "user123", "2026", "10", "photo.webp")));
    } finally {
      cleanTempMediaDir(tempDir);
    }
  });

  // ---------------------------------------------------------------------------
  // 4. Atomic Write Pattern & Missing File Handling
  // ---------------------------------------------------------------------------
  await t.test("4. Atomic Write Pattern & Missing File Handling", async () => {
    const tempDir = createTempMediaDir();
    const provider = new LocalStorageProvider({
      baseDir: tempDir,
      publicBaseUrl: "https://www.8bloggen.com/media"
    });

    try {
      const sampleBuffer = Buffer.from("test image payload bytes for 8bloggen media");
      const sampleKey = "media/articles/user123/2026/10/sample.webp";

      // 4.1 Upload payload must be a Buffer
      await assert.rejects(
        async () => provider.upload({ key: sampleKey, buffer: "not-a-buffer" }),
        { code: "ERR_INVALID_BUFFER" }
      );

      // 4.2 Valid upload creates directory, file, and returns correct metadata
      const uploadRes = await provider.upload({
        key: sampleKey,
        buffer: sampleBuffer,
        mimeType: "image/webp"
      });
      assert.strictEqual(uploadRes.key, sampleKey);
      assert.strictEqual(uploadRes.sizeBytes, sampleBuffer.length);
      assert.strictEqual(uploadRes.url, "https://www.8bloggen.com/media/articles/user123/2026/10/sample.webp");

      // Verify file exists on disk with exact bytes
      const physicalPath = provider._resolveFilePath(sampleKey);
      assert.ok(fs.existsSync(physicalPath));
      const onDiskContent = fs.readFileSync(physicalPath);
      assert.deepStrictEqual(onDiskContent, sampleBuffer);

      // Verify no leftover .tmp files
      const dirFiles = fs.readdirSync(path.dirname(physicalPath));
      assert.ok(!dirFiles.some(f => f.includes(".tmp.")));

      // 4.3 exists() returns true for uploaded file and false for nonexistent file
      assert.strictEqual(await provider.exists(sampleKey), true);
      assert.strictEqual(await provider.exists("media/articles/user123/2026/10/nonexistent.webp"), false);

      // 4.4 delete() deletes file and returns true; second delete returns false safely
      const deleteRes1 = await provider.delete(sampleKey);
      assert.strictEqual(deleteRes1, true);
      assert.strictEqual(fs.existsSync(physicalPath), false);

      const deleteRes2 = await provider.delete(sampleKey);
      assert.strictEqual(deleteRes2, false);
    } finally {
      cleanTempMediaDir(tempDir);
    }
  });

  // ---------------------------------------------------------------------------
  // 5. Public URL Generation & Anti-Duplication
  // ---------------------------------------------------------------------------
  await t.test("5. Public URL Generation & Anti-Duplication", () => {
    // 5.1 When publicBaseUrl is domain without /media
    const p1 = new LocalStorageProvider({
      baseDir: os.tmpdir(),
      publicBaseUrl: "https://www.8bloggen.com"
    });
    assert.strictEqual(
      p1.getPublicUrl("media/articles/123/test.webp"),
      "https://www.8bloggen.com/media/articles/123/test.webp"
    );

    // 5.2 When publicBaseUrl ends with /media, key starting with media/ does not duplicate
    const p2 = new LocalStorageProvider({
      baseDir: os.tmpdir(),
      publicBaseUrl: "https://www.8bloggen.com/media"
    });
    assert.strictEqual(
      p2.getPublicUrl("media/articles/123/test.webp"),
      "https://www.8bloggen.com/media/articles/123/test.webp"
    );

    // 5.3 Normalizes trailing slashes on base URL
    const p3 = new LocalStorageProvider({
      baseDir: os.tmpdir(),
      publicBaseUrl: "https://www.8bloggen.com/media///"
    });
    assert.strictEqual(
      p3.getPublicUrl("media/articles/123/test.webp"),
      "https://www.8bloggen.com/media/articles/123/test.webp"
    );

    // 5.4 Relative /media public URL
    const p4 = new LocalStorageProvider({
      baseDir: os.tmpdir(),
      publicBaseUrl: "/media"
    });
    assert.strictEqual(
      p4.getPublicUrl("media/articles/123/test.webp"),
      "/media/articles/123/test.webp"
    );

    // 5.5 Backward-compatible development /media-dev
    const p5 = new LocalStorageProvider({
      baseDir: os.tmpdir(),
      publicBaseUrl: "/media-dev"
    });
    assert.strictEqual(
      p5.getPublicUrl("media/articles/123/test.webp"),
      "/media-dev/media/articles/123/test.webp"
    );
  });

  // ---------------------------------------------------------------------------
  // 6. Media Service Variant Processing with LocalStorageProvider
  // ---------------------------------------------------------------------------
  await t.test("6. Media Service Variant Processing & File Persistence", async () => {
    const tempDir = createTempMediaDir();
    const provider = new LocalStorageProvider({
      baseDir: tempDir,
      publicBaseUrl: "https://www.8bloggen.com/media"
    });

    const origSave = MediaAsset.prototype.save;
    const quotaService = require("../modules/quota/quota.service");
    const origCanUpload = quotaService.canUploadMedia;

    try {
      // Mock Mongoose save and quota check for fast, isolated unit execution
      MediaAsset.prototype.save = async function () {
        if (!this._id) {
          this._id = "507f1f77bcf86cd799439011";
        }
        return this;
      };
      quotaService.canUploadMedia = async () => ({ allowed: true });

      const mediaService = new MediaService(provider);
      const testBuffer = await createTestImageBuffer(400, 300);

      const fakeUser = {
        _id: "707f1f77bcf86cd799439301",
        id: "707f1f77bcf86cd799439301",
        role: "writer"
      };

      const asset = await mediaService.uploadMedia({
        file: {
          buffer: testBuffer,
          mimetype: "image/png",
          originalname: "hero-test-image.png"
        },
        userId: fakeUser.id,
        altText: "A test hero image",
        caption: "Test caption"
      });

      assert.ok(asset);
      assert.strictEqual(asset.originalFilename, "hero-test-image.png");
      assert.strictEqual(asset.mimeType, "image/png");
      assert.ok(asset.publicUrl.includes("https://www.8bloggen.com/media/articles/"));
      assert.ok(asset.sha256);

      // Verify responsive variants exist in asset object
      assert.ok(asset.variants.original);
      assert.strictEqual(asset.variants.original.mimeType, "image/webp");
      assert.ok(asset.variants.large);
      assert.ok(asset.variants.medium);
      assert.ok(asset.variants.thumbnail);
      assert.ok(asset.variants.og);

      // Verify files actually exist on disk in the temp media directory
      const origOnDisk = provider._resolveFilePath(asset.storageKey);
      assert.ok(fs.existsSync(origOnDisk), "Original WebP must exist on disk");

      // Verify variant files exist on disk
      const largeKey = asset.storageKey.replace(/\.webp$/, "_large.webp");
      const thumbKey = asset.storageKey.replace(/\.webp$/, "_thumbnail.webp");
      assert.ok(fs.existsSync(provider._resolveFilePath(largeKey)), "Large variant must exist on disk");
      assert.ok(fs.existsSync(provider._resolveFilePath(thumbKey)), "Thumbnail variant must exist on disk");
    } finally {
      MediaAsset.prototype.save = origSave;
      quotaService.canUploadMedia = origCanUpload;
      cleanTempMediaDir(tempDir);
    }
  });

  // ---------------------------------------------------------------------------
  // 7. Express Static Route Delivery & Backward Compatibility
  // ---------------------------------------------------------------------------
  await t.test("7. Express Static Route Delivery & Backward Compatibility", async () => {
    // 7.1 Existing /media-dev returns 404 for nonexistent files rather than SPA HTML
    const devRes = await request(app).get("/media-dev/nonexistent-file.png");
    assert.strictEqual(devRes.status, 404);

    // 7.2 /media route returns 404 for nonexistent files rather than SPA HTML
    const mediaRes = await request(app).get("/media/nonexistent-variant.webp");
    assert.strictEqual(mediaRes.status, 404);

    // 7.3 Traversal in static request is blocked safely
    const traversalRes = await request(app).get("/media/../../package.json");
    assert.strictEqual(traversalRes.status, 404);

    // 7.4 Existing dev media files can be served via /media-dev
    // Create a temporary file in server/media-dev to test static delivery
    const devTestDir = path.join(__dirname, "../media-dev/media/test-delivery");
    fs.mkdirSync(devTestDir, { recursive: true });
    const devTestFile = path.join(devTestDir, "delivery-check.txt");
    fs.writeFileSync(devTestFile, "8bloggen static delivery verification payload");

    try {
      const liveRes = await request(app).get("/media-dev/media/test-delivery/delivery-check.txt");
      assert.strictEqual(liveRes.status, 200);
      assert.ok(liveRes.text.includes("8bloggen static delivery verification payload"));
      assert.ok(liveRes.headers["cache-control"]);
    } finally {
      if (fs.existsSync(devTestFile)) {
        fs.unlinkSync(devTestFile);
      }
      if (fs.existsSync(devTestDir)) {
        fs.rmdirSync(devTestDir);
      }
    }
  });
});
