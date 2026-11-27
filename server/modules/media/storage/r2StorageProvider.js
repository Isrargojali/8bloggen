// server/modules/media/storage/r2StorageProvider.js

const StorageProvider = require("./storageProvider");
const { S3Client, PutObjectCommand, DeleteObjectCommand, HeadObjectCommand } = require("@aws-sdk/client-s3");

class R2StorageProvider extends StorageProvider {
  constructor(config = {}) {
    super();

    const accountId = config.accountId || process.env.R2_ACCOUNT_ID;
    const accessKeyId = config.accessKeyId || process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = config.secretAccessKey || process.env.R2_SECRET_ACCESS_KEY;
    const bucket = config.bucket || process.env.R2_BUCKET_NAME;
    const publicBaseUrl = config.publicBaseUrl || process.env.R2_PUBLIC_BASE_URL || process.env.R2_PUBLIC_URL;

    this.bucket = bucket;
    this.publicBaseUrl = publicBaseUrl ? publicBaseUrl.replace(/\/+$/, "") : "";

    const endpoint = config.endpoint || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : null);

    this.client = new S3Client({
      region: config.region || "auto",
      endpoint,
      credentials: {
        accessKeyId: accessKeyId || "",
        secretAccessKey: secretAccessKey || ""
      }
    });
  }

  async upload({ key, buffer, mimeType, isPublic = true }) {
    if (!this.bucket) {
      throw new Error("R2 bucket is not configured.");
    }

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: buffer,
      ContentType: mimeType,
      CacheControl: "public, max-age=31536000, immutable"
    });

    await this.client.send(command);

    return {
      key,
      url: this.getPublicUrl(key),
      sizeBytes: buffer.length
    };
  }

  async delete(key) {
    if (!this.bucket) {
      throw new Error("R2 bucket is not configured.");
    }

    const command = new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: key
    });

    await this.client.send(command);
    return true;
  }

  getPublicUrl(key) {
    const cleanKey = key.replace(/^\/+/, "");
    if (this.publicBaseUrl) {
      return `${this.publicBaseUrl}/${cleanKey}`;
    }
    // Fallback if public base URL is not yet bound
    return `https://${this.bucket}.r2.cloudflarestorage.com/${cleanKey}`;
  }

  async exists(key) {
    if (!this.bucket) return false;

    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: key
      });
      await this.client.send(command);
      return true;
    } catch (err) {
      if (err.name === "NotFound" || err.$metadata?.httpStatusCode === 404) {
        return false;
      }
      throw err;
    }
  }

  async getSignedUrl(key, expiresInSeconds = 3600) {
    // Return direct public URL or signed url if presigner is required
    return this.getPublicUrl(key);
  }
}

module.exports = R2StorageProvider;
