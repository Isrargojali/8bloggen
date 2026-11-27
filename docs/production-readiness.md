# 8bloggen Production Readiness & Launch Architecture Guide (Phase 10)

## 1. Overview
This document specifies the production configuration, operational hardening, and migration procedures for the 8bloggen reference platform.

---

## 2. Environment Configuration Architecture

Configuration is centralized in `server/config/env.js`.

### 2.1 Mandatory Variables
| Variable | Description | Production Requirement |
| :--- | :--- | :--- |
| `NODE_ENV` | Runtime environment (`development`, `test`, `production`) | Must be `production` |
| `PORT` | TCP listener port (Default: `5000`) | Standard port binding |
| `MONGO_URI` | MongoDB replica set connection string | Authoritative credentials, replica set |
| `JWT_SECRET` | Cryptographic secret for signing tokens | Minimum 16 random characters; placeholder values strictly rejected |

### 2.2 CORS & Public Site
| Variable | Description | Production Requirement |
| :--- | :--- | :--- |
| `ALLOWED_ORIGINS` | Comma-separated trusted origins | Explicit domains only (`https://www.8bloggen.com`). Wildcards (`*`) strictly rejected |
| `SITE_URL` | Canonical public site base URL | `https://www.8bloggen.com` |

### 2.3 Media & Cloud Storage Modes
| Variable | Permitted Values | Conditions |
| :--- | :--- | :--- |
| `MEDIA_STORAGE_PROVIDER` | `local`, `memory`, `r2` | In production, must be `r2`. `local` and `memory` are strictly forbidden in production |
| `MAX_MEDIA_FILE_SIZE_BYTES` | Integer in bytes | Default `10485760` (10MB) |

#### Cloudflare R2 Credentials (Required when `MEDIA_STORAGE_PROVIDER=r2`)
- `R2_ACCOUNT_ID`: Cloudflare Account ID
- `R2_ACCESS_KEY_ID`: Cloudflare S3 API token ID
- `R2_SECRET_ACCESS_KEY`: Cloudflare S3 API token secret
- `R2_BUCKET_NAME`: Cloudflare R2 bucket name
- `R2_PUBLIC_BASE_URL`: Public CDN / Custom domain (e.g., `https://media.8bloggen.com`)

*When `MEDIA_STORAGE_PROVIDER=local` or `memory`, R2 credentials are NOT required.*

---

## 3. Local Development Startup Experience

### Terminal 1: Backend API
```bash
cd server
npm install
npm run dev
```

If `server/.env` is missing or invalid, the server will output a structured configuration summary:
```
==================================================
❌ 8bloggen Configuration Validation Failed
==================================================
- JWT_SECRET is missing. An authoritative secret key is required.
- MONGO_URI is missing. Database connection string is required.

Please check your environment configuration:
  Create or update: server/.env
  Reference template: server/.env.example
==================================================
```

### Terminal 2: Frontend Client
```bash
cd client
npm install
npm run dev
```

---

## 4. Health & Observability Endpoints

### 4.1 Liveness Probe
`GET /api/health`
Returns HTTP 200 with service metadata and zero secrets:
```json
{
  "status": "ok",
  "service": "8bloggen-api",
  "timestamp": "2026-10-06T14:30:00.000Z",
  "environment": "production"
}
```

### 4.2 Readiness Probe
`GET /api/ready`
Verifies MongoDB connectivity. If connected, returns HTTP 200:
```json
{
  "status": "ready",
  "dependencies": {
    "database": "ok",
    "mediaProvider": "r2"
  }
}
```
If MongoDB is disconnected, returns HTTP 503 (`status: "not_ready"`), preventing load balancers from routing traffic to an unready container.

---

## 5. Security & Protection Headers

Responses automatically include defense-in-depth headers:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `X-XSS-Protection: 0`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`
- `Cross-Origin-Opener-Policy: same-origin-allow-popups`
- `Content-Security-Policy`: Tailored to permit Vite assets, Google Fonts, and external/R2 media assets without breaking application functionality.
- `X-Request-ID`: Unique tracing UUID propagated across headers and error responses.

---

## 6. Legacy Migration Planning & Assessment

### 6.1 Dry-Run Assessment (Zero Database Writes)
```bash
node scripts/assessLegacyMigration.js --dry-run
```
Evaluates legacy `Blog` records against the controlled `Article` taxonomy and reports:
- Total legacy blogs
- Migration ready count
- Requires category mapping
- Requires source review
- Missing media
- Slug collisions

### 6.2 Pre-Migration Backup Strategy
Prior to any future production write migration:
1. **MongoDB Snapshot:** `mongodump --uri="$MONGO_URI" --archive=backup_pre_migration_$(date +%F).archive --gzip`
2. **Local Uploads Archive:** `tar -czvf uploads_backup_$(date +%F).tar.gz server/uploads/`
3. **Environment Backup:** Record Git SHA and configuration verification hash.

### 6.3 Restore & Rollback Strategy
If a future data migration encounters unexpected anomalies:
1. **Application Rollback:** Revert deployment container to previous stable Git release tag. Legacy `Blog` system and `/blogs` endpoints remain intact and functional.
2. **Database Rollback:** `mongorestore --drop --archive=backup_pre_migration_$(date +%F).archive --gzip`
3. **Media Rollback:** Extract `uploads_backup_$(date +%F).tar.gz` to `server/uploads/`.
