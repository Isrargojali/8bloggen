# 8bloggen Phase 10.17: Persistent Hostinger VPS Media Storage Architectural Audit

> **Phase Mapping & Reconciliation Notice:**  
> Historically, the Startup Reliability implementation was recorded in `docs/phase-10.17-startup-reliability.md` and `server/tests/phase10_17.test.js`.  
> Under the canonical engineering lifecycle mapping:
> - **Phase 10.16:** Startup reliability and database readiness audit.
> - **Phase 10.16.1:** Startup reliability implementation (documented in `phase-10.17-startup-reliability.md` and `phase10_17.test.js`).
> - **Phase 10.17:** Persistent VPS media-storage architectural audit (this document).
> - **Phase 10.18:** Persistent VPS media-storage implementation (`phase-10.18-vps-disk-media-implementation.md` and `phase10_18.test.js`).

---

## Executive Summary

This architectural audit evaluated whether 8bloggen.com can reliably and securely utilize persistent local disk storage on the existing Hostinger VPS instead of Cloudflare R2 object storage.

**Conclusion:**  
Hostinger VPS local disk storage is technically feasible, cost-effective for current stage workloads, and architecturally compatible with 8bloggen's existing storage provider abstraction. It eliminates external Cloudflare R2 dependencies and egress billing while preserving future migration paths to R2/S3.

However, moving from distributed cloud object storage to single-host disk storage introduces critical operational responsibilities regarding path security, container volume mounts, disk quotas, atomic file writes, and disaster-recovery backup pipelines.

---

## Architectural Findings

### 1. Storage Abstraction Layer
The application utilizes a clean provider abstraction:
- `server/modules/media/storage/storageProvider.js` (abstract base class defining `upload`, `delete`, `getPublicUrl`, `exists`, `getSignedUrl`).
- `server/modules/media/storage/index.js` (factory returning `R2StorageProvider`, `LocalStorageProvider`, or `MemoryStorageProvider`).
- `server/modules/media/media.service.js` (orchestrates upload validation, WebP processing with Sharp, responsive variants, storage key generation, quota checking, and MongoDB `MediaAsset` persistence).

Because `media.service.js` consumes only the abstract `StorageProvider` interface, introducing an explicit `MEDIA_STORAGE_PROVIDER=vps-disk` provider requires zero modifications to upload endpoints, variant processing, or database records.

### 2. File Resolution & Filesystem Security
The existing `LocalStorageProvider` was designed primarily for local development (`server/media-dev`):
- Path resolution previously relied on `path.normalize(key).replace(/^(\.\.[\/\\])+/, "")`.
- **Security Finding:** This was insufficient for production multi-tenant environments. An attacker could craft encoded traversals (`%2e%2e%2f`), absolute paths, or null-byte injections.
- **Remediation Required for Phase 10.18:** Strict containment enforcement via `path.resolve`, verification that resolved paths start strictly with `baseDir + path.sep`, verification of `fs.realpathSync` to defeat symlink escapes, and atomic write patterns (`.tmp` sibling + rename).

### 3. Container & Host Boundaries
- The production server runs in Docker (`8bloggen-server`) via `docker-compose.yml`.
- The current compose mounts `./server/uploads:/app/uploads` for legacy blog images.
- A persistent VPS disk provider requires mounting a dedicated host directory (e.g., `/var/www/8bloggen/media` on host to `/app/media` in container).
- The container runs as Node 20 on Alpine (`WORKDIR /app`). Host directory permissions must be owned by or writable by the container user (UID 1000 or root).

### 4. Nginx Reverse Proxy Integration
- In production, Nginx terminates SSL and serves static assets (`/assets/` and legacy `/uploads/`).
- By adding a location block for `/media/` pointing directly to the persistent host directory, Nginx can offload static media serving entirely from the Node.js event loop:
  ```nginx
  location /media/ {
      alias /var/www/8bloggen/media/;
      expires 30d;
      add_header Cache-Control "public";
      access_log off;
  }
  ```
- As a resilient fallback, Express must also mount `/media` static middleware in case requests reach Node.js directly.

### 5. Media Key and Variant Consistency
- Media keys are generated as:
  `media/articles/{userId}/{year}/{month}/{uuid}.webp` or `media/organizations/{orgId}/{year}/{month}/{uuid}.webp`
- Variants are generated as `_large.webp`, `_medium.webp`, `_thumbnail.webp`, `_og.webp`.
- URLs generated must map predictably to the public domain without double-prefixing `/media/media/`.

### 6. Operational & Disaster Recovery Realities
- **Single Point of Failure:** Unlike Cloudflare R2 (triple-replicated across cloud regions), VPS disk storage resides on a single virtual disk.
- **Backup Prerequisite:** An automated off-host backup strategy (e.g., nightly Restic/Borg/rsync snapshots to offsite S3/B2 storage) is mandatory before storing irreplaceable production media.
- **Disk Monitoring:** VPS disk capacity must be monitored with alerts at 75% and 90% utilization.
