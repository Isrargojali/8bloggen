# 8bloggen Phase 10.18: Persistent Hostinger VPS Media Storage Implementation & Verification

> **Implementation & Verification Phase Only:**  
> This phase represents local code implementation, hardening, and automated verification. **Zero deployment occurred.** No live services, production databases, cloud buckets, VPS filesystems, DNS, or SSL certificates were accessed or modified.

---

## 1. Phase-Numbering Reconciliation

To resolve historical naming overlaps without breaking legacy file paths or test references, the canonical engineering lifecycle mapping is:

| Canonical Phase | Scope / Objective | Authoritative Documentation | Test Suite |
| :--- | :--- | :--- | :--- |
| **Phase 10.16** | Startup reliability and database readiness audit | Audit report in conversation history | N/A (read-only audit) |
| **Phase 10.16.1** | Startup reliability and database outage resilience implementation | [`docs/phase-10.17-startup-reliability.md`](file:///d:/8bloggen/docs/phase-10.17-startup-reliability.md) *(preserved filename)* | [`server/tests/phase10_17.test.js`](file:///d:/8bloggen/server/tests/phase10_17.test.js) *(preserved filename)* |
| **Phase 10.17** | Persistent VPS media-storage architectural audit | [`docs/phase-10.17-vps-media-storage-audit.md`](file:///d:/8bloggen/docs/phase-10.17-vps-media-storage-audit.md) | N/A (read-only audit) |
| **Phase 10.18** | Persistent VPS media-storage implementation & verification | [`docs/phase-10.18-vps-disk-media-implementation.md`](file:///d:/8bloggen/docs/phase-10.18-vps-disk-media-implementation.md) | [`server/tests/phase10_18.test.js`](file:///d:/8bloggen/server/tests/phase10_18.test.js) |

*Note: In accordance with safety rules, historical test and documentation filenames (`phase10_17.test.js` and `phase-10.17-startup-reliability.md`) were preserved untouched to prevent breaking existing build scripts and cross-references.*

---

## 2. Architecture: Before vs. After

### Before Phase 10.18
- In production, `MEDIA_STORAGE_PROVIDER` was required to be `r2` (Cloudflare R2 object storage). Setting any other provider caused startup validation to reject the environment.
- In development, media files defaulted to `local` (`server/media-dev`), while tests used `memory`.
- Serving of media files was bifurcated: `/media-dev` was mounted in Express for development only, while `/uploads` served legacy blog files.
- `LocalStorageProvider` had rudimentary path sanitization (`replace(/^(\.\.[\/\\])+/, "")`) that did not protect against encoded traversal, symlink escapes, or interrupted partial writes.

### After Phase 10.18
- An explicit provider `MEDIA_STORAGE_PROVIDER=vps-disk` is introduced for persistent host disk storage on Hostinger VPS.
- In production, both `vps-disk` and `r2` are valid first-class options; silent fallback to development storage (`local`) or volatile `memory` remains strictly forbidden.
- `LocalStorageProvider` is fully hardened with strict containment checks (`path.resolve` + prefix validation), null-byte rejection, encoded traversal handling, symlink resolution checks, and atomic writes via temporary files and rename operations.
- Express mounts `/media` for direct static serving from `LOCAL_MEDIA_PATH`, with backwards compatibility preserved for `/media-dev` and `/uploads`.
- Public URLs are generated canonically with anti-duplication logic preventing accidental `/media/media/` path duplication when base URLs or reverse-proxy aliases terminate in `/media`.

---

## 3. Files and Components Changed

1. **[`server/config/env.js`](file:///d:/8bloggen/server/config/env.js)**:
   - Added `"vps-disk"` to allowed `validProviders`.
   - Updated production validation: permits `vps-disk` and `r2`, rejects `local` and `memory`.
   - When `MEDIA_STORAGE_PROVIDER=vps-disk`, validates that `LOCAL_MEDIA_PATH` is a valid absolute path and `LOCAL_MEDIA_PUBLIC_URL` is a valid public URL.
   - Populated `config.media.vpsDisk` with sanitized configuration.
   - Enhanced `getSafeStartupSummary()` to log media provider, storage path, and public URL on startup without leaking secrets.

2. **[`server/modules/media/storage/localStorageProvider.js`](file:///d:/8bloggen/server/modules/media/storage/localStorageProvider.js)**:
   - Hardened `_resolveFilePath(key)`: validates non-empty string, rejects null bytes, decodes URI components safely, normalizes paths, verifies strict base directory containment, and checks `realpathSync` against symlink escapes.
   - Implemented atomic write pattern in `upload()`: writes to a unique temporary file (`${filePath}.tmp.${Date.now()}.${randomSuffix}`) in the same directory and renames to the destination path, automatically cleaning up temporary files on error.
   - Hardened `delete(key)` and `exists(key)`: safe ENOENT handling, zero crashes on missing files.
   - Implemented URL generation with path anti-duplication in `getPublicUrl(key)`.

3. **[`server/modules/media/storage/index.js`](file:///d:/8bloggen/server/modules/media/storage/index.js)**:
   - Added `vps-disk` provider handling in `getStorageProvider()`.
   - In production, enforces that `LOCAL_MEDIA_PATH` and `LOCAL_MEDIA_PUBLIC_URL` are configured and absolute before instantiating `LocalStorageProvider`.
   - Preserves 100% backward compatibility for `local`, `memory`, and `r2`.

4. **[`server/index.js`](file:///d:/8bloggen/server/index.js)**:
   - Mounted `/media` static delivery route backed by `LOCAL_MEDIA_PATH` with 30-day client cache headers.
   - Added support for nested `/media` directories inside the storage root.
   - Updated SPA wildcard catch-all to bypass `/media/`, `/media-dev/`, and `/uploads/` so missing media files return HTTP 404 rather than falling through to `index.html`.

5. **[`server/modules/media/media.service.js`](file:///d:/8bloggen/server/modules/media/media.service.js)**:
   - Attached `MediaService` constructor to the default instance export for custom instantiation in tests.

6. **[`server/tests/phase10_18.test.js`](file:///d:/8bloggen/server/tests/phase10_18.test.js)**:
   - Comprehensive test suite covering environment validation, provider factory isolation, traversal protection, atomic writes, URL generation, Sharp variant processing, and Express static route delivery.

---

## 4. Provider Selection & Environment Configuration

### Required Environment Variables for Production (`NODE_ENV=production`)

```bash
# ------------------------------------------------------------------------------
# MEDIA STORAGE PROVIDER (MANDATORY IN PRODUCTION)
# ------------------------------------------------------------------------------
# Must be set to 'vps-disk' (for persistent VPS host storage) or 'r2' (Cloudflare)
MEDIA_STORAGE_PROVIDER=vps-disk

# Mandatory when MEDIA_STORAGE_PROVIDER=vps-disk:
# Absolute filesystem path inside container or host where media assets reside
LOCAL_MEDIA_PATH=/app/media

# Mandatory when MEDIA_STORAGE_PROVIDER=vps-disk:
# Public canonical base URL for media assets (e.g. https://www.8bloggen.com/media)
LOCAL_MEDIA_PUBLIC_URL=https://www.8bloggen.com/media
```

### Startup Validation Matrix

| Environment | Provider | Config Provided | Startup Outcome |
| :--- | :--- | :--- | :--- |
| `production` | *(not set)* | None | **FAIL:** Must explicitly configure `vps-disk` or `r2`. Cannot default to local. |
| `production` | `local` | None | **FAIL:** `local` forbidden in production. |
| `production` | `memory` | None | **FAIL:** `memory` forbidden in production. |
| `production` | `vps-disk` | Missing `LOCAL_MEDIA_PATH` | **FAIL:** `LOCAL_MEDIA_PATH` is required in production. |
| `production` | `vps-disk` | `LOCAL_MEDIA_PATH=./uploads` | **FAIL:** `LOCAL_MEDIA_PATH` must be an absolute path. |
| `production` | `vps-disk` | Missing `LOCAL_MEDIA_PUBLIC_URL` | **FAIL:** `LOCAL_MEDIA_PUBLIC_URL` is required in production. |
| `production` | `vps-disk` | `LOCAL_MEDIA_PUBLIC_URL=bad url` | **FAIL:** `LOCAL_MEDIA_PUBLIC_URL` is malformed. |
| `production` | `vps-disk` | Absolute path + valid URL | **PASS:** Starts with persistent VPS disk storage. |
| `development` | *(not set)* | None | **PASS:** Defaults to `local` (`server/media-dev`). |
| `development` | `vps-disk` | None | **PASS:** Defaults to `media-dev` and `/media`. |
| `test` | *(not set)* | None | **PASS:** Defaults to `memory`. |

---

## 5. Security Architecture & Threat Modeling

### Path Traversal Defense
The application enforces defense-in-depth on candidate storage paths:
1. **Type & Null-Byte Verification:** Keys must be non-empty strings and cannot contain `\0` (null byte poison).
2. **Safe URI Component Decoding:** Keys are decoded with `decodeURIComponent` inside a `try/catch`. Malformed sequences are rejected immediately (`ERR_ILLEGAL_KEY`).
3. **Leading Slash Sanitization:** Leading forward slashes and backslashes are stripped (`key.replace(/^([\\\/]+)/, "")`) so `path.resolve` always evaluates relatives against `baseDir`.
4. **Strict Containment Check:**
   ```javascript
   const expectedPrefix = resolvedBase.endsWith(path.sep) ? resolvedBase : resolvedBase + path.sep;
   if (!candidatePath.startsWith(expectedPrefix) && candidatePath !== resolvedBase) {
     throw new Error("Path traversal rejected: key resolves outside media root.");
   }
   ```
   This prevents `../../`, `sub/../../`, and drive escapes from referencing files outside `baseDir`.
5. **Symlink Escape Defense:** If the target path exists on disk, `fs.realpathSync` is compared against `fs.realpathSync(resolvedBase)`. If the target points to a symlink destination outside the media root, `ERR_SYMLINK_ESCAPE` is thrown.

### Atomic Write Pattern
Direct writes can leave zero-byte or truncated files during sudden process termination, container eviction, or out-of-disk events.
`LocalStorageProvider` uses an atomic write sequence:
1. Writes payload to a unique sibling file: `${filePath}.tmp.${Date.now()}.${randomHex}`.
2. Performs an atomic `fs.promises.rename` to the final destination.
3. If an error occurs, catches the exception, deletes the temporary file, and throws a sanitized error without leaking internal server paths.

---

## 6. Verification & Automated Test Results

### Dedicated Test Suite: `server/tests/phase10_18.test.js`
All 7 subtests (+ 1 root test) pass with 100% success:

```
TAP version 13
# Subtest: Phase 10.18 — Persistent Hostinger VPS Media Storage Implementation & Security
    # Subtest: 1. Environment Configuration Validation (vps-disk)
    ok 1 - 1. Environment Configuration Validation (vps-disk)
    # Subtest: 2. Storage Provider Factory Selection & Isolation
    ok 2 - 2. Storage Provider Factory Selection & Isolation
    # Subtest: 3. Filesystem Security & Traversal Protections
    ok 3 - 3. Filesystem Security & Traversal Protections
    # Subtest: 4. Atomic Write Pattern & Missing File Handling
    ok 4 - 4. Atomic Write Pattern & Missing File Handling
    # Subtest: 5. Public URL Generation & Anti-Duplication
    ok 5 - 5. Public URL Generation & Anti-Duplication
    # Subtest: 6. Media Service Variant Processing & File Persistence
    ok 6 - 6. Media Service Variant Processing & File Persistence
    # Subtest: 7. Express Static Route Delivery & Backward Compatibility
    ok 7 - 7. Express Static Route Delivery & Backward Compatibility
    1..7
ok 1 - Phase 10.18 — Persistent Hostinger VPS Media Storage Implementation & Security
1..1
# tests 8
# suites 0
# pass 8
# fail 0
# cancelled 0
# skipped 0
# todo 0
```

### Full Backend Regression Suite
- Total test files: **27 test suites**.
- Existing Phase 10.13.1 tests: **8/8 pass**.
- Existing Phase 10.17 startup reliability tests: **9/9 pass**.
- Existing Phase 7 media & cloud storage tests: **pass without regression**.
- Upload security tests: **pass**.

---

## 7. Future Hostinger VPS Deployment Blueprint

When ready for operational deployment, the following steps must be executed on the Hostinger VPS:

### Step 1: Create Host Storage Directory
On the VPS host:
```bash
sudo mkdir -p /var/www/8bloggen/media
sudo chown -R 1000:1000 /var/www/8bloggen/media
sudo chmod 755 /var/www/8bloggen/media
```

### Step 2: Docker Compose Volume Mount
Update `docker-compose.yml` to mount the host media directory into the container:
```yaml
services:
  server:
    volumes:
      - ./server/uploads:/app/uploads
      - /var/www/8bloggen/media:/app/media
```

### Step 3: Production Environment Variables
In `server/.env` on the VPS:
```bash
MEDIA_STORAGE_PROVIDER=vps-disk
LOCAL_MEDIA_PATH=/app/media
LOCAL_MEDIA_PUBLIC_URL=https://www.8bloggen.com/media
```

### Step 4: Nginx Static Acceleration (Recommended)
Add the `/media/` block to `/etc/nginx/sites-available/8bloggen.conf` before `proxy_pass http://127.0.0.1:5000`:
```nginx
location /media/ {
    alias /var/www/8bloggen/media/;
    expires 30d;
    add_header Cache-Control "public";
    access_log off;
    try_files $uri $uri/ /media/$uri =404;
}
```
Test and reload Nginx:
```bash
sudo nginx -t
sudo systemctl reload nginx
```

### Step 5: Backup & Disaster Recovery Automation
Because VPS disk is not triple-replicated like Cloudflare R2, configure an automated daily off-host backup script using Restic, Borg, or AWS CLI:
```bash
# Example nightly cron job syncing media to offsite S3/B2 storage
0 3 * * * rsync -avz --delete /var/www/8bloggen/media/ backup-user@remote-storage:/backups/8bloggen/media/
```

### Step 6: Disk Monitoring
Add disk utilization alerts at 75% and 90% via Prometheus node_exporter or a simple cron check:
```bash
# Check available disk space
df -h /var/www/8bloggen/media
```

### Rollback Plan
If VPS disk storage needs to be reverted to Cloudflare R2:
1. Update `server/.env` on the VPS:
   ```bash
   MEDIA_STORAGE_PROVIDER=r2
   ```
2. Ensure `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET_NAME` are populated.
3. Restart the container:
   ```bash
   docker compose restart server
   ```
4. Remove the Nginx `/media/` block and reload Nginx.

---

## 8. Known Limitations

1. **Single-Node Storage:** VPS disk storage resides on the Hostinger VPS virtual disk. Without external backups, a VPS disk failure or accidental instance termination would result in data loss. Offsite backups are mandatory.
2. **Disk Capacity Limits:** Local VPS disk is bounded by the VPS hosting plan tier (e.g. 50GB–200GB SSD). Disk monitoring must be maintained.
3. **No Multi-Region Edge Caching by Default:** Unlike Cloudflare R2 with Cloudflare CDN, assets served directly from VPS disk rely on Nginx caching and client caching (`Cache-Control: public, max-age=2592000`). Cloudflare CDN proxying in front of `www.8bloggen.com` can still cache these static assets at edge POPs.

---

## 9. Non-Deployment Confirmation

- **No deployment was performed.**
- **No production `.env` files were modified or inspected.**
- **No secrets or credentials were logged.**
- **No git commits, tags, or branches were pushed.**
- All changes are local to repository `D:\8bloggen`.
