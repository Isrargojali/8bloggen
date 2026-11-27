# 8bloggen — Production Configuration & Deployment Runbook

> **Document Status:** Authoritative Configuration Reference (Phase 10.13.1)  
> **Safety Notice:** Contains NO active credentials or live secrets. All commands are intended for human execution during the approved production provisioning phase.  
> **DO NOT RUN YET — FUTURE HUMAN STEP**

---

## 1. Executive Summary

Phase 10.13 identified critical deployment gaps, workflow omissions, and configuration inconsistencies in the production readiness posture of **8bloggen** (the regional reference platform for Gilgit-Baltistan). Phase 10.13.1 resolves all local configuration ambiguities, hardens runtime safety guards, verifies taxonomy consistency, and provides an exact human-executable deployment plan.

---

## 2. Protected Workflow Gap Analysis (`.github/workflows/deploy.yml`)

The production deployment workflow (`.github/workflows/deploy.yml`) is **strictly protected** and was **NOT modified** during this audit. 

### 2.1 Current Workflow State
The workflow SSH script currently executes:
```bash
cat > .env << EOF
MONGO_URI=$MONGO_URI
JWT_SECRET=$JWT_SECRET
ADMIN_SECRET_KEY=$ADMIN_SECRET_KEY
GROQ_API_KEY=$GROQ_API_KEY
PORT=5000
EOF
```

### 2.2 Critical Missing Environment Variables
1. `NODE_ENV=production` — Missing from generated `.env` on VPS.
2. `SITE_URL` — Missing; required for canonical URLs, sitemaps, OpenGraph, and Twitter tags.
3. `ALLOWED_ORIGINS` — Missing; required for strict CORS policy enforcement.
4. `MEDIA_STORAGE_PROVIDER=r2` — Missing; defaults fail in production if unconfigured.
5. `R2_ACCOUNT_ID` — Missing; Cloudflare Account ID for S3-compatible API.
6. `R2_ACCESS_KEY_ID` — Missing; S3 access key ID.
7. `R2_SECRET_ACCESS_KEY` — Missing; S3 secret key.
8. `R2_BUCKET_NAME` — Missing; production bucket name.
9. `R2_PUBLIC_BASE_URL` — Missing; public custom media CDN domain (`https://media.8bloggen.com`).

### 2.3 Deprecated / Optional Variables Currently Injected
- `ADMIN_SECRET_KEY` — **DEPRECATED**. Public admin self-signup was removed; all admin promotions now execute via CLI.
- `GROQ_API_KEY` — **OPTIONAL / LEGACY PRESERVED**. Core platform articles, verification, and moderation do not require Groq.

### 2.4 Future Workflow Patch Plan (For Approved Deployment Phase)
```diff
--- a/.github/workflows/deploy.yml
+++ b/.github/workflows/deploy.yml
@@ -34,7 +34,7 @@ jobs:
           key: ${{ secrets.VPS_SSH_KEY }}
           port: ${{ secrets.VPS_PORT }}
           command_timeout: 30m
-          envs: MONGO_URI,JWT_SECRET,ADMIN_SECRET_KEY,GROQ_API_KEY
+          envs: MONGO_URI,JWT_SECRET,SITE_URL,ALLOWED_ORIGINS,MEDIA_STORAGE_PROVIDER,R2_ACCOUNT_ID,R2_ACCESS_KEY_ID,R2_SECRET_ACCESS_KEY,R2_BUCKET_NAME,R2_PUBLIC_BASE_URL,GROQ_API_KEY
           script: |
             mkdir -p /var/www
             cd /var/www
@@ -49,10 +49,17 @@ jobs:
             
             # Create .env file from GitHub configuration
             cat > .env << EOF
+            NODE_ENV=production
+            PORT=5000
+            SITE_URL=$SITE_URL
+            ALLOWED_ORIGINS=$ALLOWED_ORIGINS
             MONGO_URI=$MONGO_URI
             JWT_SECRET=$JWT_SECRET
-            ADMIN_SECRET_KEY=$ADMIN_SECRET_KEY
+            MEDIA_STORAGE_PROVIDER=$MEDIA_STORAGE_PROVIDER
+            R2_ACCOUNT_ID=$R2_ACCOUNT_ID
+            R2_ACCESS_KEY_ID=$R2_ACCESS_KEY_ID
+            R2_SECRET_ACCESS_KEY=$R2_SECRET_ACCESS_KEY
+            R2_BUCKET_NAME=$R2_BUCKET_NAME
+            R2_PUBLIC_BASE_URL=$R2_PUBLIC_BASE_URL
             GROQ_API_KEY=$GROQ_API_KEY
-            PORT=5000
             EOF
```

---

## 3. Production Environment Variables Authoritative Matrix

| Variable Name | Alias | Status | Required in Prod? | GitHub Actions Classification | Description |
|:---|:---|:---|:---:|:---:|:---|
| `NODE_ENV` | — | Active | **Yes** | Hardcoded `production` | Node execution environment |
| `PORT` | — | Active | **Yes** | Variable (5000) | Express HTTP listening port |
| `SITE_URL` | `BASE_URL` | Active | **Yes** | Repository Variable | Canonical URL (`https://www.8bloggen.com`) |
| `ALLOWED_ORIGINS` | `CLIENT_URL` | Active | **Yes** | Repository Variable | Comma-delimited CORS origins |
| `MONGO_URI` | `MONGODB_URI` | Active | **Yes** | **Repository Secret** | MongoDB Atlas connection string |
| `JWT_SECRET` | — | Active | **Yes** | **Repository Secret** | HMAC secret (minimum 32 characters) |
| `MEDIA_STORAGE_PROVIDER`| — | Active | **Yes** | Repository Variable | Must be `r2` in production |
| `R2_ACCOUNT_ID` | — | Active | **Yes** | Repository Variable | Cloudflare Account ID |
| `R2_ACCESS_KEY_ID` | — | Active | **Yes** | **Repository Secret** | Cloudflare R2 S3 API Key ID |
| `R2_SECRET_ACCESS_KEY` | — | Active | **Yes** | **Repository Secret** | Cloudflare R2 S3 Secret Access Key |
| `R2_BUCKET_NAME` | — | Active | **Yes** | Repository Variable | S3 Bucket (`8bloggen-media-prod`) |
| `R2_PUBLIC_BASE_URL` | `R2_PUBLIC_URL` | Active | **Yes** | Repository Variable | Public CDN Base URL (`https://media.8bloggen.com`) |
| `GROQ_API_KEY` | — | Preserved | **No** (Optional) | Repository Secret | Optional AI blog generation key |
| `ADMIN_SECRET_KEY` | — | **Deprecated**| **No** | None | Obsolete self-registration token |
| `VITE_BACKEND_URL` | — | Deprecated | **No** (Client) | None (Same-Origin) | Client uses same-origin `/api` |

---

## 4. Production Nginx Architecture & Patch Plan

### 4.1 Architecture Rationale
- **Static Asset Delivery**: Nginx directly serves `/assets/*` from `/var/www/8bloggen/client/dist/assets` with 1-year immutable caching.
- **Legacy Media**: Nginx directly serves `/uploads/*` from `/var/www/8bloggen/server/uploads` with 30-day client caching.
- **Dynamic HTML Documents**: Nginx proxies all non-static page requests (`/`, `/articles/*`, `/category/*`, `/organizations/*`, etc.) to Express at `http://127.0.0.1:5000`. Express reads `index.html` and injects OpenGraph, Twitter Card, and JSON-LD meta tags before responding.
- **Anti-Cloaking**: Humans and search engine crawlers receive the exact same dynamically hydrated HTML document.
- **Security & Efficiency**: Obsolete WebSocket headers (`Upgrade`, `Connection: upgrade`) are removed. Upload ceiling set to `12M` to accommodate 10MB payloads with multipart envelope overhead.

### 4.2 Production Host Nginx Configuration (`/etc/nginx/sites-available/8bloggen`)
See authoritative file: `nginx.conf.example`.

---

## 5. MongoDB Production Index Manifest & Strategy

### 5.1 Auto-Index Policy
In production, Mongoose's default `autoIndex: true` must NOT be relied upon to dynamically build indexes during application boot, as building indexes on high-concurrency production collections can lock operations or degrade latency.

### 5.2 Authoritative Index Manifest

| Collection | Fields | Options | Type | Launch Requirement |
|:---|:---|:---:|:---:|:---:|
| `users` | `email: 1` | `{ unique: true }` | Standard | **Required before launch** |
| `users` | `slug: 1` | `{ sparse: true }` | Standard | Recommended before launch |
| `users` | `createdAt: -1` | — | Standard | Can build post-launch |
| `users` | `role: 1, createdAt: -1` | — | Compound | Recommended before launch |
| `categories` | `key: 1` | `{ unique: true }` | Standard | **Required before launch** |
| `categories` | `slug: 1` | `{ unique: true }` | Standard | **Required before launch** |
| `categories` | `displayOrder: 1` | — | Standard | Recommended before launch |
| `categories` | `isActive: 1, displayOrder: 1` | — | Compound | Recommended before launch |
| `articles` | `slug: 1` | `{ unique: true }` | Standard | **Required before launch** |
| `articles` | `status: 1, publishedAt: -1` | — | Compound | **Required before launch** |
| `articles` | `categoryId: 1, status: 1, publishedAt: -1` | — | Compound | **Required before launch** |
| `articles` | `organizationId: 1, status: 1, publishedAt: -1` | — | Compound | Recommended before launch |
| `articles` | `contributorId: 1, status: 1, publishedAt: -1` | — | Compound | Recommended before launch |
| `articles` | `status: 1, slaDeadline: 1` | — | Compound | Recommended before launch |
| `articles` | `legacy.legacyBlogId: 1` | `{ sparse: true }` | Standard | Recommended before launch |
| `articlerevisions` | `articleId: 1, revisionNumber: 1` | `{ unique: true }` | Compound | **Required before launch** |
| `articlerevisions` | `articleId: 1, createdAt: -1` | — | Compound | Recommended before launch |
| `articlerevisions` | `title: "text", summary: "text"` | — | Text | **Required before launch** |
| `subscriptions` | `entityType: 1, entityId: 1` | `{ unique: true }` | Compound | **Required before launch** |
| `plans` | `slug: 1` | `{ unique: true }` | Standard | **Required before launch** |
| `plans` | `type: 1, isActive: 1, displayOrder: 1` | — | Compound | Recommended before launch |
| `organizationmemberships` | `organizationId: 1, userId: 1` | `{ unique: true }` | Compound | **Required before launch** |
| `mediaassets` | `uploadedBy: 1, status: 1, createdAt: -1` | — | Compound | Recommended before launch |
| `mediaassets` | `organizationId: 1, status: 1, createdAt: -1` | — | Compound | Recommended before launch |
| `verificationevents` | `articleId: 1, createdAt: -1` | — | Compound | Recommended before launch |
| `moderationevents` | `articleId: 1, createdAt: -1` | — | Compound | Recommended before launch |
| `blogs` | `createdAt: -1` | — | Standard | Preserved for legacy |

---

## 6. Category Taxonomy & Seeding Procedure

### 6.1 The Six Controlled Categories (Non-Negotiable)
1. **History & Timeline** (`history` / `history-timeline`)
2. **Places** (`places` / `places`)
3. **Culture & Traditions** (`culture` / `culture-traditions`)
4. **Languages** (`languages` / `languages`)
5. **Food & Cuisine** (`food` / `food-cuisine`)
6. **People & Data** (`people-data` / `people-data`)

*Generic categories (`technology`, `business`, `lifestyle`, `health`, `science`, `entertainment`) are strictly forbidden and rejected by schema validation.*

### 6.2 Seeding Command (Dry-Run vs. Production Execution)
```bash
# DO NOT RUN YET — FUTURE HUMAN STEP

# 1. Read-Only Verification (Default)
node scripts/seedCategories.js

# 2. Production Execution with Explicit Confirmation
node scripts/seedCategories.js --execute --confirm-production
```

---

## 7. Plan Seeding Procedure

### 7.1 Initial Plans
1. **Personal Free** (`personal-free`) — 1 published article, 1 article/mo, 3 images/article, 100MB storage.
2. **Organization Pilot** (`organization-pilot`) — 10 published articles, 10 articles/mo, 8 images/article, 1GB storage, 5 seats.

### 7.2 Seeding Command
```bash
# DO NOT RUN YET — FUTURE HUMAN STEP

# 1. Read-Only Verification (Default)
node server/scripts/seedPlans.js

# 2. Production Execution with Explicit Confirmation
node server/scripts/seedPlans.js --execute --confirm-production
```

---

## 8. Administrative User Bootstrap Procedure

### 8.1 Safety Rules
- Public signup assigns `writer` role.
- Role management utility defaults to **DRY RUN**.
- Requires explicit `--execute` and `--confirm-production`.

### 8.2 Execution Steps
```bash
# DO NOT RUN YET — FUTURE HUMAN STEP

# 1. User signs up normally via frontend UI or API:
#    email: admin@8bloggen.com

# 2. Inspect proposed promotion in dry-run mode:
node scripts/setUserRole.js --email=admin@8bloggen.com --role=admin

# 3. Apply promotion with production confirmation:
node scripts/setUserRole.js --email=admin@8bloggen.com --role=admin --execute --confirm-production
```

---

## 9. Comprehensive Human Action Checklist

### Phase A: Before First Deploy (Infrastructure Provisioning)
1. Provision MongoDB Atlas cluster (M10+ recommended for automated daily backups and point-in-time recovery).
2. Whitelist Hostinger VPS IP in MongoDB Atlas Network Access.
3. Provision Cloudflare R2 bucket (`8bloggen-media-prod`).
4. Attach Custom Domain `media.8bloggen.com` to R2 bucket with SSL.
5. Create S3 API Tokens in Cloudflare (Permissions: Object Read & Write).
6. Configure DNS in Cloudflare:
   - `8bloggen.com` -> Hostinger VPS A Record
   - `www.8bloggen.com` -> CNAME to root
   - `media.8bloggen.com` -> Cloudflare R2 Custom Domain
7. Populate GitHub Actions Secrets & Variables according to Section 3.

### Phase B: During First Deploy
1. Patch `.github/workflows/deploy.yml` with the approved patch from Section 2.4.
2. Update `/etc/nginx/sites-available/8bloggen` on Hostinger VPS using `nginx.conf.example`.
3. Test Nginx syntax: `nginx -t`.
4. Issue Let's Encrypt SSL: `certbot --nginx -d 8bloggen.com -d www.8bloggen.com`.
5. Trigger GitHub Actions deployment by pushing to `master`.

### Phase C: After First Deploy (Initialization)
1. Verify Docker containers are healthy: `docker compose ps`.
2. Execute dry-run category seed: `docker compose exec server node ../scripts/seedCategories.js`.
3. Execute confirmed category seed: `docker compose exec server node ../scripts/seedCategories.js --execute --confirm-production`.
4. Execute confirmed plan seed: `docker compose exec server node scripts/seedPlans.js --execute --confirm-production`.
5. Create initial administrator account via UI.
6. Elevate administrator: `docker compose exec server node ../scripts/setUserRole.js --email=admin@8bloggen.com --role=admin --execute --confirm-production`.

### Phase D: Post-Launch Validation
1. Verify `GET https://www.8bloggen.com/api/health` returns `{"status":"ok"}`.
2. Verify `GET https://www.8bloggen.com/api/ready` returns `{"ready":true,"database":"connected"}`.
3. Verify `GET https://www.8bloggen.com/sitemap.xml` returns 200 with `<urlset>`.
4. Verify `GET https://www.8bloggen.com/robots.txt` returns 200 with `Allow: /` and `Disallow: /admin/`.
5. Verify article creation and media upload delivers files via `media.8bloggen.com`.
