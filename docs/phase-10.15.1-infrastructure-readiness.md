# 8bloggen Phase 10.15.1: Infrastructure Readiness Audit and Human Setup Plan

## 1. Executive Summary

This audit assesses the physical infrastructure readiness of the 8bloggen platform prior to provisioning cloud resources or deploying staging infrastructure.

### Baseline Status:
- **Application Code:** 100% verified locally.
- **Automated Tests:** **352 / 352 PASS** across 72 test suites (0 failures).
- **Client Production Build:** Compiles cleanly (`vite build` in 37.10s, 0 errors).
- **Cloud Infrastructure State:** **UNCONFIGURED**. MongoDB Atlas, Cloudflare R2, DNS records, SSL certificates, and VPS staging directories have not yet been provisioned by the human operator.
- **Critical Finding:** The current GitHub Actions deployment workflow (`.github/workflows/deploy.yml`) is missing critical environment variables (`NODE_ENV`, `MEDIA_STORAGE_PROVIDER`, `R2_*`, `SITE_URL`, `ALLOWED_ORIGINS`). Furthermore, any `git push` to `master` currently triggers an immediate deployment attempt to the VPS.

This document serves as an exhaustive infrastructure inventory and a beginner-friendly, step-by-step human setup guide divided into manageable milestones.

---

## 2. Verified Current Repository and Infrastructure State

| Component | Repository Implementation | Verified State | Action Required |
| :--- | :--- | :---: | :--- |
| **Repository Path** | `d:\8bloggen` | Active | Preserve local edits |
| **Active Branch** | `master` | Clean branch tracking | **DO NOT PUSH** (push triggers deploy) |
| **Node.js Target** | Node.js v20 LTS (`alpine`) | Verified in Dockerfiles | Install Node v20 on VPS host |
| **Server Runtime** | Express 4.21.2 on port 5000 | Verified in `server/index.js` | Staging runs on port 5001 |
| **Frontend Framework** | React 19 + Vite 6.3.1 + TailwindCSS 4 | Verified in `client/package.json` | Production bundle in `client/dist` |
| **Health Probes** | `/api/health` & `/api/ready` | Active in `server/routes/health.js` | Test on staging startup |
| **Storage Engine** | Cloudflare R2 via AWS SDK S3 | Implemented in `server/modules/media`| Provision R2 bucket & token |
| **Database Engine** | Mongoose 8.13.2 | Verified in `server/index.js` | Provision Atlas cluster |
| **Deployment Mode** | Docker Compose (`docker-compose.yml`) | Active in root | Staging requires isolated config |
| **Web Reverse Proxy** | Nginx (`nginx.conf.example`) | Ready template | Requires SSL & reverse proxy setup |

---

## 3. Environment Variable Matrix

The application configuration is centralized in `server/config/env.js`. Startup validation halts execution if mandatory variables are missing.

| Variable Name | Type / Status | Plain English Purpose | Where Read | Startup Requirement | Present in `.env.example`? | Present in `deploy.yml`? | Target Storage Location | Exact Human Action Required |
| :--- | :---: | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `NODE_ENV` | Mandatory | Controls strict production validation | `server/config/env.js:46` | **Yes** | Yes (`development`) | **NO (Missing)** | Server `.env` & GitHub Variable | Set to `production` |
| `PORT` | Optional | HTTP listener port (default: 5000) | `server/config/env.js:109` | No (defaults 5000) | Yes (`5000`) | Yes (`5000`) | Server `.env` & GitHub Variable | Set to `5001` for staging, `5000` for prod |
| `MONGO_URI` | **Mandatory** | MongoDB Atlas connection string | `server/config/env.js:63` | **Yes (Fatal)** | Yes (placeholder) | Yes (`$MONGO_URI`) | **GitHub Secret & Server .env** | Copy Atlas connection string |
| `MONGODB_URI` | Fallback | Alias for `MONGO_URI` | `server/config/env.js:63` | No | No | No | N/A | None (`MONGO_URI` preferred) |
| `JWT_SECRET` | **Mandatory** | HMAC token signing key (min 16 chars) | `server/config/env.js:51` | **Yes (Fatal)** | Yes (placeholder) | Yes (`$JWT_SECRET`) | **GitHub Secret & Server .env** | Generate 32+ char random string |
| `ADMIN_SECRET_KEY` | Deprecated | Legacy administrative setup key | `server/config/env.js:145`| No | Yes (placeholder) | Yes (`$ADMIN_SECRET_KEY`) | Optional Server `.env` | Leave empty or generate token |
| `SITE_URL` | Mandatory | Canonical public URL (SEO / sitemap) | `server/config/env.js:135`| No (defaults prod) | Yes (`https://www.8bloggen.com`) | **NO (Missing)** | GitHub Variable & Server `.env` | Set to `https://staging.8bloggen.com` |
| `BASE_URL` | Fallback | Alias for `SITE_URL` | `server/config/env.js:135`| No | No | No | N/A | None (`SITE_URL` preferred) |
| `ALLOWED_ORIGINS` | Mandatory | Permitted browser CORS domains | `server/config/env.js:118`| **Yes in Prod** | Yes | **NO (Missing)** | GitHub Variable & Server `.env` | Set to `https://staging.8bloggen.com` |
| `MEDIA_STORAGE_PROVIDER`| **Mandatory** | Storage backend (`r2` in production) | `server/config/env.js:69` | **Yes in Prod** | Yes (`local`) | **NO (Missing)** | GitHub Variable & Server `.env` | **Must be set to `r2`** |
| `MAX_MEDIA_FILE_SIZE_BYTES`| Optional | Max upload size (default 10MB) | `server/config/env.js:114`| No (default 10MB) | Yes (`10485760`) | No | Server `.env` | Keep default (`10485760`) |
| `R2_ACCOUNT_ID` | Conditional | Cloudflare Account Identifier | `server/config/env.js:93` | **Yes if r2** | Yes (placeholder) | **NO (Missing)** | GitHub Variable & Server `.env` | Copy from Cloudflare Dashboard |
| `R2_ACCESS_KEY_ID` | Conditional | S3 API Access Key for R2 | `server/config/env.js:94` | **Yes if r2** | Yes (placeholder) | **NO (Missing)** | **GitHub Secret & Server .env** | Copy from R2 API Token |
| `R2_SECRET_ACCESS_KEY` | Conditional | S3 API Secret Key for R2 | `server/config/env.js:95` | **Yes if r2** | Yes (placeholder) | **NO (Missing)** | **GitHub Secret & Server .env** | Copy from R2 API Token |
| `R2_BUCKET_NAME` | Conditional | Storage bucket name | `server/config/env.js:96` | **Yes if r2** | Yes (placeholder) | **NO (Missing)** | GitHub Variable & Server `.env` | Set to `8bloggen-media-staging` |
| `R2_PUBLIC_BASE_URL` | Conditional | Custom edge CDN URL for media | `server/config/env.js:97` | **Yes if r2** | Yes (placeholder) | **NO (Missing)** | GitHub Variable & Server `.env` | Set to `https://staging-media.8bloggen.com` |
| `GROQ_API_KEY` | Optional | Groq AI blog drafting key | `server/config/env.js:156`| No | Yes (placeholder) | Yes (`$GROQ_API_KEY`) | GitHub Secret (Optional) | Add if using AI drafting |
| `VPS_HOST` | Deployment | IPv4 address of Hostinger VPS | Workflow only | Workflow only | No | Yes (`$VPS_HOST`) | **GitHub Secret** | Copy VPS IP address |
| `VPS_USERNAME` | Deployment | SSH login user (e.g. `root`) | Workflow only | Workflow only | No | Yes (`$VPS_USERNAME`) | **GitHub Secret** | Set to `root` or deploy user |
| `VPS_SSH_KEY` | Deployment | Private SSH key for server access | Workflow only | Workflow only | No | Yes (`$VPS_SSH_KEY`) | **GitHub Secret** | Paste private SSH key |
| `VPS_PORT` | Deployment | SSH port (default 22) | Workflow only | Workflow only | No | Yes (`$VPS_PORT`) | **GitHub Secret** | Set to `22` |

---

## 4. MongoDB Atlas Setup Requirements

1. **Startup Dependency:** Mandatory. If `MONGO_URI` is missing or invalid, the Express server will refuse to start. `/api/ready` will return HTTP 503 (`status: "not_ready"`).
2. **Configuration Variable:** `MONGO_URI` (with `MONGODB_URI` as alias).
3. **Database Name Isolation:** The database name is appended directly to the URI path:
   - Staging: `...mongodb.net/8bloggen_staging?retryWrites=true&w=majority`
   - Production: `...mongodb.net/8bloggen_production?retryWrites=true&w=majority`
   - *Both databases can safely reside within the same Atlas project or cluster while remaining completely isolated.*
4. **Network Access Control:**
   - Add only the **Hostinger VPS IPv4 Address** (`x.x.x.x/32`).
   - Do **NOT** leave `0.0.0.0/0` (global access) open.
5. **Role-Based Users:**
   - Staging User: `8bloggen_staging_user` (scoped exclusively to readWrite on `8bloggen_staging`).
   - Production User: `8bloggen_prod_user` (scoped exclusively to readWrite on `8bloggen_production`).
6. **Mandatory Schema Indexes:**
   - Unique: `users.email`, `categories.key`, `categories.slug`, `articles.slug`, `articlerevisions.(articleId, revisionNumber)`, `organizations.slug`, `organizationmemberships.(organizationId, userId)`, `plans.slug`, `mediaassets.key`.
   - Text Search Index: `{ title: "text", summary: "text" }` on collection `articlerevisions`.
7. **Index Tooling Verification:**
   - Inspection: `node scripts/auditIndexes.js` (100% read-only).
   - Creation: `node scripts/buildIndexes.js --execute` (requires `--confirm-production` in production).
8. **Accidental Production Targeting Safeguards:**
   - All seed and build scripts (`seedCategories.js`, `seedPlans.js`, `buildIndexes.js`, `setUserRole.js`) detect `NODE_ENV=production` and immediately abort unless explicitly passed `--confirm-production`.

---

## 5. Cloudflare R2 Setup Requirements

1. **Production Startup Requirement:** In production (`NODE_ENV=production`), `MEDIA_STORAGE_PROVIDER` **must** be set to `"r2"`. Setting it to `"local"` or `"memory"` triggers a fatal startup exception.
2. **Missing Deployment Mappings:** `.github/workflows/deploy.yml` currently omits all R2 variables. They must be configured in GitHub Secrets and GitHub Variables before production deployment.
3. **Bucket Name Standards:**
   - Staging Bucket: `8bloggen-media-staging`
   - Production Bucket: `8bloggen-media-prod`
4. **Public Edge CDN Domains:**
   - Staging Media: `https://staging-media.8bloggen.com`
   - Production Media: `https://media.8bloggen.com`
5. **API Token Scoping:**
   - Token Name: `8bloggen-storage-token`
   - Permissions: **Object Read & Write** only.
   - Bucket Scope: Restricted to `8bloggen-media-staging` and `8bloggen-media-prod`.
   - Never grant Cloudflare Account Admin or Global API access.
6. **Outage Resilience:**
   - If Cloudflare R2 is unreachable, upload operations return a clean HTTP 503/500 error (`"Media storage provider unavailable. Please retry shortly."`).
   - Existing published articles continue to render cached images.
   - Text drafts continue saving safely in MongoDB.
   - **Zero files are written to local ephemeral container storage.**

---

## 6. DNS, SSL, and Domain Setup Requirements

### 6.1 Candidate Hosts Verification
- Canonical Production Site: `https://www.8bloggen.com` (verified across all canonical meta tags).
- Production Apex Host: `https://8bloggen.com` (redirects permanently to `www`).
- Production Media CDN: `https://media.8bloggen.com` (Cloudflare R2 custom domain).
- Staging Site: `https://staging.8bloggen.com` (isolated QA host).
- Staging Media CDN: `https://staging-media.8bloggen.com` (staging R2 custom domain).

### 6.2 Required DNS Records
| Record Type | Hostname / Name | Target / Destination | Proxy Status | Service |
| :---: | :--- | :--- | :---: | :--- |
| **A** | `8bloggen.com` | `<VPS_IP_ADDRESS>` | DNS Only (or Proxied) | Apex Redirect |
| **A** | `www.8bloggen.com` | `<VPS_IP_ADDRESS>` | DNS Only (or Proxied) | **Canonical Site** |
| **A** | `staging.8bloggen.com` | `<VPS_IP_ADDRESS>` | DNS Only (or Proxied) | Staging QA Site |
| **CNAME** | `media.8bloggen.com` | Custom Domain in R2 | Proxied | R2 Production Media |
| **CNAME** | `staging-media.8bloggen.com`| Custom Domain in R2 | Proxied | R2 Staging Media |

### 6.3 SSL Certificates
- VPS Let's Encrypt Certbot:
  - `certbot --nginx -d 8bloggen.com -d www.8bloggen.com` (Production)
  - `certbot --nginx -d staging.8bloggen.com` (Staging)
- Cloudflare Managed SSL:
  - Cloudflare automatically manages Universal SSL for `media.8bloggen.com` and `staging-media.8bloggen.com`.

---

## 7. VPS and Nginx Requirements

### 7.1 Architecture Reconciliation
- **Host Nginx (`nginx.conf.example`):** Listens on port 80/443, terminates SSL, serves static `/assets/` directly from disk with immutable caching, and proxies dynamic routes (`/`, `/api/`, `/articles/*`, etc.) to Express.
- **Dynamic SEO Head Injection:** Express intercepts HTML page requests and injects OpenGraph, Twitter Cards, and JSON-LD metadata into `index.html` before sending it to crawlers and users.
- **Payload Limits:** `client_max_body_size 12M` accommodates 10MB media files plus multipart boundary overhead.

### 7.2 Staging Nginx Protection
Staging must be strictly protected from crawler indexation:
1. Nginx header: `add_header X-Robots-Tag "noindex, nofollow, noarchive" always;`
2. Staging robots endpoint: `return 200 "User-agent: *\nDisallow: /\n";`
3. Optional HTTP Basic Authentication: Protect `/` with `.htpasswd` if private testing is preferred.

---

## 8. GitHub Secrets and Variables Requirements

### 8.1 GitHub Secrets (Sensitive Credentials)
- `VPS_HOST` — VPS IPv4 address
- `VPS_USERNAME` — SSH user (`root`)
- `VPS_SSH_KEY` — Private SSH key
- `VPS_PORT` — SSH port (`22`)
- `MONGO_URI` — Production Atlas MongoDB connection string
- `JWT_SECRET` — 32+ character cryptographic secret
- `R2_ACCESS_KEY_ID` — Cloudflare R2 API token ID
- `R2_SECRET_ACCESS_KEY` — Cloudflare R2 API token secret
- `GROQ_API_KEY` — *(Optional)* Groq AI generation key

### 8.2 GitHub Variables (Non-Sensitive Operational Config)
- `NODE_ENV` = `production`
- `PORT` = `5000`
- `SITE_URL` = `https://www.8bloggen.com`
- `ALLOWED_ORIGINS` = `https://www.8bloggen.com,https://8bloggen.com`
- `MEDIA_STORAGE_PROVIDER` = `r2`
- `R2_ACCOUNT_ID` = `<Cloudflare_Account_ID>`
- `R2_BUCKET_NAME` = `8bloggen-media-prod`
- `R2_PUBLIC_BASE_URL` = `https://media.8bloggen.com`

---

## 9. Deployment Workflow Gaps (Read-Only Analysis)

> [!WARNING]
> ### CRITICAL OPERATIONAL WARNING: PUSH TO MASTER TRIGGERS DEPLOYMENT
> The existing workflow `.github/workflows/deploy.yml` triggers automatically on `push: branches: [master]`.
> Any `git push origin master` will immediately attempt an SSH deployment to the VPS.
> DO NOT push to `master` until all VPS and GitHub secrets are configured!

### Workflow Defects Identified:
1. **Missing Variables:** The SSH script in `deploy.yml` (lines 52–58) writes only `MONGO_URI`, `JWT_SECRET`, `ADMIN_SECRET_KEY`, `GROQ_API_KEY`, and `PORT=5000` to `.env`. It omits `NODE_ENV`, `MEDIA_STORAGE_PROVIDER`, `SITE_URL`, `ALLOWED_ORIGINS`, and all `R2_*` variables.
2. **Startup Failure Risk:** Because `server/config/env.js` strictly validates environment variables in production, a container deployed with the current workflow will either fail startup immediately (missing `R2` credentials) or default to `NODE_ENV=development` with insecure local storage!
3. **No Staging Workflow:** The workflow only deploys to `/var/www/8bloggen`. Staging requires a manual deployment or a dedicated staging workflow.

### FUTURE HUMAN-APPROVED WORKFLOW CHANGE REQUIRED:
*(Concept only — Do NOT modify `.github/workflows/deploy.yml` now)*
The human operator must eventually update `.github/workflows/deploy.yml` to inject the missing variables from GitHub Secrets and Variables when deploying.

---

## 10. Staging Isolation Assessment

| Isolation Factor | Staging Specification | Production Specification | Risk Assessment |
| :--- | :--- | :--- | :---: |
| **Domain** | `staging.8bloggen.com` | `www.8bloggen.com` | **Zero collision** |
| **VPS Port** | Port `5001` | Port `5000` | **Zero collision** |
| **VPS Directory** | `/var/www/8bloggen-staging` | `/var/www/8bloggen` | **Isolated git clones** |
| **Database** | `8bloggen_staging` | `8bloggen_production` | **Zero data overlap** |
| **Media Bucket** | `8bloggen-media-staging` | `8bloggen-media-prod` | **Zero asset overlap** |
| **JWT Signing Key**| Unique 32-char staging secret | Unique 32-char prod secret | **Sessions isolated** |
| **Search Indexing**| Blocked (`X-Robots-Tag: noindex`)| Publicly indexable | **SEO safe** |

---

## 11. Seed and Initial Admin Safety

### 11.1 The Six Canonical Categories
The categories defined in `server/domain/categoryKeys.js` and `scripts/seedCategories.js` are strictly:
1. `History & Timeline` (`slug: "history-timeline"`, `key: "history"`)
2. `Places` (`slug: "places"`, `key: "places"`)
3. `Culture & Traditions` (`slug: "culture-traditions"`, `key: "culture"`)
4. `Languages` (`slug: "languages"`, `key: "languages"`)
5. `Food & Cuisine` (`slug: "food-cuisine"`, `key: "food"`)
6. `People & Data` (`slug: "people-data"`, `key: "people-data"`)

### 11.2 Authoritative Plans and Quotas
Verified in `server/scripts/seedPlans.js` and `server/modules/quota/quota.service.js`:
- **Personal Free (`personal-free`):**
  - Published Articles: **1**
  - Articles Per Month: **1**
  - Images Per Article: **3**
  - Storage: **100 MB** (`104,857,600` bytes)
  - Seats: `null` (Individual)
- **Organization Pilot (`organization-pilot`):**
  - Published Articles: **10**
  - Articles Per Month: **10**
  - Images Per Article: **8**
  - Storage: **1 GB** (`1,073,741,824` bytes)
  - Seats: **5**

### 11.3 Safe Admin Provisioning
The utility `scripts/setUserRole.js` safely promotes a user:
- Usage: `node scripts/setUserRole.js --email=admin@8bloggen.com --role=admin --execute`
- Safeguards: Requires user to already exist via standard registration; defaults to dry-run; requires `--confirm-production` in production; masks database credentials in console output.

---

## 12. Security, SEO, and Performance Risks

1. **Staging Indexation Risk:** If `X-Robots-Tag: noindex, nofollow` is omitted from Nginx, search engines might index staging content, causing duplicate content penalties on launch.
2. **Workflow Push Trigger Risk:** Pushing commits to `master` without setting VPS secrets will fail the GitHub Action and may disrupt the server.
3. **Database Exposure Risk:** Whitelisting `0.0.0.0/0` in MongoDB Atlas leaves the cluster vulnerable to brute-force credential stuffing. Only the VPS IP should be whitelisted.
4. **Bucket Permission Creep:** Granting admin permissions to the R2 token allows accidental deletion of all buckets in the Cloudflare account. The token must be scoped to Object Read & Write on designated buckets only.

---

## 13. Actual Tests and Build Results

Executed locally on October 13, 2026:

### Backend Test Suite:
```
TAP version 13
1..26
# tests 352
# suites 72
# pass 352
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 276320.9881
```
**Result: 352 / 352 PASS (100% pass rate across 72 suites).**

### Frontend Production Build:
```
vite v6.3.1 building for production...
✓ 268 modules transformed.
rendering chunks...
dist/index.html                                       0.86 kB │ gzip:   0.47 kB
dist/assets/index-DV8SX6Ua.css                      104.36 kB │ gzip:  17.78 kB
dist/assets/SubmissionReadiness-BHspSMCc.js         336.22 kB │ gzip:  99.38 kB
dist/assets/index-CFyjcibe.js                       383.14 kB │ gzip: 118.76 kB
✓ built in 37.10s
```
**Result: Clean production build with 0 errors.**

---

## 14. Prioritized Blocker List

| Level | Blocker Description | Required Resolution |
| :---: | :--- | :--- |
| **P0** | **External Infrastructure Unprovisioned** | Human operator must provision MongoDB Atlas, Cloudflare R2, DNS, and SSL. |
| **P0** | **GitHub Workflow Variable Omissions** | Current `.github/workflows/deploy.yml` fails production startup validation. |
| **P1** | **Automatic Deploy on Push to Master** | Any push to `master` prematurely triggers VPS deployment. |
| **P1** | **Staging Environment Uninitialized** | `/var/www/8bloggen-staging` directory, Nginx config, and port 5001 mapping required. |
| **P2** | **R2 Custom Domain DNS Propagation** | Custom domains `media` and `staging-media` require DNS attachment in Cloudflare. |

---

## 15. Ordered, Beginner-Friendly Human Setup Checklist

Follow these milestones in exact sequence. Do not attempt multiple milestones simultaneously.

```mermaid
graph TD
    M1["Milestone 1: MongoDB Atlas Cluster & Staging DB"] --> M2["Milestone 2: Cloudflare R2 Buckets & API Token"]
    M2 --> M3["Milestone 3: DNS Records (A & CNAME)"]
    M3 --> M4["Milestone 4: Hostinger VPS Setup & Staging Dir"]
    M4 --> M5["Milestone 5: Staging Nginx & SSL Certificate"]
    M5 --> M6["Milestone 6: Staging .env & Service Start"]
    M6 --> M7["Milestone 7: Staging Database Seeding & Admin Promotion"]
    M7 --> M8["Milestone 8: Staging Smoke Tests & Verification"]
```

---

### MILESTONE 1: MongoDB Atlas Setup

#### 1. Where to go:
Log in to [MongoDB Atlas](https://cloud.mongodb.com/).

#### 2. What to click or create:
1. Click **Create** to deploy a new database.
2. Select **Shared (M0)** (Free Sandbox for Staging) or **Dedicated (M10)** for Production.
3. Choose Cloud Provider: **AWS**, Region: Closest to your VPS (e.g. Frankfurt `eu-central-1`).
4. Cluster Name: `8bloggen-cluster`. Click **Create Cluster**.
5. Under **Security** -> **Quickstart**:
   - Create Database User: `8bloggen_staging_user`.
   - Click **Autogenerate Secure Password**.
6. Under **Network Access**:
   - Click **Add IP Address**.
   - Enter your **Hostinger VPS IPv4 address** with `/32` (e.g. `185.123.45.67/32`).
   - Description: `Hostinger VPS`. Click **Confirm**.

#### 3. What information to save securely:
- Username: `8bloggen_staging_user`
- Autogenerated Password: `[SAVE IN PASSWORD MANAGER - NEVER SHARE]`
- Connection String: Click **Connect** -> **Drivers** -> Copy the URI.
  Format: `mongodb+srv://8bloggen_staging_user:<PASSWORD>@8bloggen-cluster.xxxx.mongodb.net/8bloggen_staging?retryWrites=true&w=majority`

#### 4. What is safe to share vs never share:
- **SAFE TO SHARE:** Cluster hostname (`8bloggen-cluster.xxxx.mongodb.net`), database name (`8bloggen_staging`).
- **NEVER SHARE:** The database user password or the full connection string containing the password!

#### 5. How to verify success:
In Atlas dashboard under **Database**, you should see `8bloggen-cluster` with status `Active`, and under **Network Access**, your VPS IP with status `Active`.

#### 6. What to do next:
Proceed to Milestone 2.

---

### MILESTONE 2: Cloudflare R2 Buckets & API Tokens

#### 1. Where to go:
Log in to [Cloudflare Dashboard](https://dash.cloudflare.com/) and click **R2** in the left menu.

#### 2. What to click or create:
1. Click **Create Bucket**:
   - Name: `8bloggen-media-staging` -> Click **Create Bucket**.
2. Click **Create Bucket** again:
   - Name: `8bloggen-media-prod` -> Click **Create Bucket**.
3. Go back to **R2 Overview** -> Click **Manage R2 API Tokens** (right sidebar).
4. Click **Create API Token**:
   - Token Name: `8bloggen-app-storage-token`.
   - Permissions: Select **Object Read & Write** (Do NOT choose Admin).
   - Specify Buckets: Select `8bloggen-media-staging` and `8bloggen-media-prod`.
   - Click **Create API Token**.

#### 3. What information to save securely:
- `Account ID` (found on R2 overview page).
- `Access Key ID` `[SAVE IN PASSWORD MANAGER]`
- `Secret Access Key` `[SAVE IN PASSWORD MANAGER - NEVER SHARE]`

#### 4. What is safe to share vs never share:
- **SAFE TO SHARE:** Bucket names (`8bloggen-media-staging`), Account ID.
- **NEVER SHARE:** `Access Key ID` or `Secret Access Key`!

#### 5. How to verify success:
Both buckets appear in your R2 Bucket list, and the API token is listed with permissions `Object Read & Write`.

#### 6. What to do next:
Proceed to Milestone 3.

---

### MILESTONE 3: DNS Records Setup

#### 1. Where to go:
Go to your Domain DNS management (Cloudflare DNS or Domain Registrar).

#### 2. What to click or create:
Add the following DNS records pointing to your Hostinger VPS IPv4:
1. **Record 1 (Apex):**
   - Type: `A`, Name: `@` (or `8bloggen.com`), IPv4: `<YOUR_VPS_IP>`, Proxy: DNS Only (or Proxied).
2. **Record 2 (Canonical www):**
   - Type: `A`, Name: `www`, IPv4: `<YOUR_VPS_IP>`, Proxy: DNS Only (or Proxied).
3. **Record 3 (Staging):**
   - Type: `A`, Name: `staging`, IPv4: `<YOUR_VPS_IP>`, Proxy: DNS Only (or Proxied).

Connect Custom Domains in Cloudflare R2:
1. In Cloudflare R2 -> Click bucket `8bloggen-media-staging` -> **Settings** tab.
2. Under **Custom Domains** -> Click **Connect Domain**.
3. Enter: `staging-media.8bloggen.com` -> Click **Continue** -> **Connect Domain**.
4. In Cloudflare R2 -> Click bucket `8bloggen-media-prod` -> **Settings** tab.
5. Connect domain: `media.8bloggen.com`.

#### 3. What information to save securely:
- Verified domain names.

#### 4. What is safe to share vs never share:
- Domain names and record types are safe to share.

#### 5. How to verify success:
Run in your local terminal:
```bash
nslookup staging.8bloggen.com
```
It should return your VPS IP address.

#### 6. What to do next:
Proceed to Milestone 4.

---

### MILESTONE 4: Hostinger VPS Preparation & Staging Directory

#### 1. Where to go:
SSH into your Hostinger VPS terminal:
```bash
ssh root@<YOUR_VPS_IP>
```

#### 2. What to run:
```bash
# Ensure Node 20, git, and Nginx are installed
apt update && apt install -y git nginx curl

# Create staging directory isolated from production
mkdir -p /var/www/8bloggen-staging
cd /var/www/8bloggen-staging

# Clone repository into staging directory
git clone https://github.com/Isrargojali/8bloggen.git .

# Install dependencies and build client bundle
cd /var/www/8bloggen-staging/server && npm ci --production
cd /var/www/8bloggen-staging/client && npm ci && npm run build
```

#### 3. What to verify:
Client build succeeds and generates `/var/www/8bloggen-staging/client/dist`.

#### 4. What to do next:
Proceed to Milestone 5.

---

### MILESTONE 5: Staging Nginx Configuration & SSL

#### 1. Where to go:
On the VPS terminal:
```bash
nano /etc/nginx/sites-available/8bloggen-staging
```

#### 2. What to paste:
Paste the verified staging Nginx template:
```nginx
server {
    listen 80;
    server_name staging.8bloggen.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name staging.8bloggen.com;

    client_max_body_size 12M;

    # Strictly disallow all search engines from indexing staging
    add_header X-Robots-Tag "noindex, nofollow, noarchive" always;

    location /assets/ {
        alias /var/www/8bloggen-staging/client/dist/assets/;
        expires 7d;
        add_header Cache-Control "public";
        access_log off;
    }

    location = /robots.txt {
        default_type text/plain;
        return 200 "User-agent: *\nDisallow: /\n";
    }

    location /api/ {
        proxy_pass http://127.0.0.1:5001/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        proxy_pass http://127.0.0.1:5001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable site and issue SSL:
```bash
ln -s /etc/nginx/sites-available/8bloggen-staging /etc/nginx/sites-enabled/
nginx -t
systemctl restart nginx

# Issue Let's Encrypt SSL certificate
apt install -y certbot python3-certbot-nginx
certbot --nginx -d staging.8bloggen.com
```

#### 3. What to do next:
Proceed to Milestone 6.

---

### MILESTONE 6: Staging `.env` Configuration & Service Launch

#### 1. Where to go:
On the VPS terminal:
```bash
nano /var/www/8bloggen-staging/server/.env
```

#### 2. What to fill:
Fill in your collected staging credentials:
```bash
NODE_ENV=production
PORT=5001
SITE_URL=https://staging.8bloggen.com
ALLOWED_ORIGINS=https://staging.8bloggen.com
MONGO_URI=mongodb+srv://8bloggen_staging_user:<PASSWORD>@8bloggen-cluster.xxxx.mongodb.net/8bloggen_staging?retryWrites=true&w=majority
JWT_SECRET=<GENERATE_A_RANDOM_32_CHAR_STRING>
MEDIA_STORAGE_PROVIDER=r2
MAX_MEDIA_FILE_SIZE_BYTES=10485760
R2_ACCOUNT_ID=<YOUR_CLOUDFLARE_ACCOUNT_ID>
R2_ACCESS_KEY_ID=<YOUR_R2_ACCESS_KEY_ID>
R2_SECRET_ACCESS_KEY=<YOUR_R2_SECRET_ACCESS_KEY>
R2_BUCKET_NAME=8bloggen-media-staging
R2_PUBLIC_BASE_URL=https://staging-media.8bloggen.com
```

#### 3. Start the service with PM2:
```bash
npm install -g pm2
cd /var/www/8bloggen-staging/server
pm2 start index.js --name "8bloggen-staging"
pm2 save
```

#### 4. Verify health probes:
```bash
curl -I https://staging.8bloggen.com/api/health
# Expect: HTTP/2 200

curl -s https://staging.8bloggen.com/api/ready
# Expect: {"status":"ready","dependencies":{"database":"ok","mediaProvider":"r2"}}
```

#### 5. What to do next:
Proceed to Milestone 7.

---

### MILESTONE 7: Staging Database Seeding & Admin Promotion

#### 1. Run Index Audit (Read-Only):
```bash
cd /var/www/8bloggen-staging
node scripts/auditIndexes.js
```
If missing indexes are reported on the empty database, build them:
```bash
node scripts/buildIndexes.js --execute
```

#### 2. Seed the 6 Canonical Categories:
```bash
node scripts/seedCategories.js --execute
```
*Expected: Successfully seeds History & Timeline, Places, Culture & Traditions, Languages, Food & Cuisine, People & Data.*

#### 3. Seed Authoritative Plans:
```bash
node server/scripts/seedPlans.js --apply
```
*Expected: Seeds Personal Free (1 article, 100MB) and Organization Pilot (10 articles, 1GB, 5 seats).*

#### 4. Register and Promote Staging Admin:
1. Open browser: Navigate to `https://staging.8bloggen.com/signup`.
2. Register an account (e.g. `admin@8bloggen.com`).
3. Promote to Admin via CLI:
```bash
cd /var/www/8bloggen-staging
node scripts/setUserRole.js --email="admin@8bloggen.com" --role=admin --execute
```

#### 5. What to do next:
Proceed to Milestone 8.

---

### MILESTONE 8: Staging Smoke Testing & Functional Verification

Perform the following smoke tests on `https://staging.8bloggen.com`:
1. **Authentication:** Log in with admin account -> Verify access to `/internal`.
2. **Article Creation & Sources:** Create article draft in `Places` -> Attach 2 web sources -> Verify validation passes.
3. **Media Upload & Delivery:** In article editor, upload an image -> Verify image displays and URL is prefixed with `https://staging-media.8bloggen.com/`.
4. **Moderation Queue:** Submit article -> Approve in moderation queue -> Verify status changes to `PUBLISHED`.
5. **Public Reader:** Visit public article URL -> Verify article renders with full-text content and cover image.
6. **Search:** Search for article keywords -> Verify result appears.
7. **Contact Form:** Submit contact form at `/contact` -> Log in as admin -> Verify message appears in `/internal/contact` with lowercase status `read`.
8. **SEO Noindex Check:** Inspect response headers using `curl -I https://staging.8bloggen.com/` -> Verify header `X-Robots-Tag: noindex, nofollow, noarchive` is present.

---

## 16. What Information the Human Operator Must Collect

| Milestone | Information Item | Sensitive? | Safe Storage Location |
| :---: | :--- | :---: | :--- |
| **1** | Atlas Cluster Hostname (`cluster.xxxx.mongodb.net`) | No | Notepad / Workspace |
| **1** | Atlas Staging Password | **YES** | Password Manager |
| **1** | Atlas Full Connection String | **YES** | Password Manager |
| **2** | Cloudflare Account ID | No | Notepad / Workspace |
| **2** | R2 API Access Key ID | **YES** | Password Manager |
| **2** | R2 API Secret Access Key | **YES** | Password Manager |
| **3** | Hostinger VPS IPv4 Address | No | Notepad / Workspace |
| **6** | Generated 32-character JWT Secret | **YES** | Password Manager |

---

## 17. Actions That Must Wait for Staging Verification

The following actions are **strictly locked** and must NOT be performed until Milestone 8 passes completely:
1. ❌ DO NOT provision the production MongoDB database (`8bloggen_production`).
2. ❌ DO NOT switch production DNS records (`8bloggen.com`, `www.8bloggen.com`).
3. ❌ DO NOT attach production custom domain `media.8bloggen.com` to live bucket.
4. ❌ DO NOT update GitHub Secrets with production credentials.
5. ❌ DO NOT patch `.github/workflows/deploy.yml`.
6. ❌ DO NOT run `git push origin master`.

---

## 18. Final Verdict

```
READY TO BEGIN MANUAL STAGING SETUP
```

All local software code, security boundaries, database models, and automated tests are 100% verified. The human operator is cleared to begin **Milestone 1 (MongoDB Atlas Setup)**.

---

## 19. Single Safest Next Action

The single safest next action for the operator is:

> **Open [MongoDB Atlas](https://cloud.mongodb.com/) in your browser, create the free shared cluster `8bloggen-cluster`, create the database user `8bloggen_staging_user`, and whitelist your VPS IP address as outlined in Milestone 1.**
>
> *(Do not run any git commands, do not touch production DNS, and do not share your database password).*

---

## FINAL SAFETY CHECK

- Workflow files modified automatically: **No**
- Git commits created: **No**
- GitHub push performed: **No**
- Production deployment triggered: **No**
- Cloud resources created automatically: **No**
- External databases or buckets modified: **No**
- Production DNS, Nginx, SSL, or environment settings changed: **No**
- Secrets exposed in report: **No**
- Seed or index-building scripts executed: **No**
