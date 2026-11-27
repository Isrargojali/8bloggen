# 8bloggen Editorial Contact Data Retention Policy & Operational Guidelines

**Phase:** 10.13.2 — Contact Inbox & Editorial Operations Integration  
**Classification:** Operational Security & Data Privacy Policy  
**Effective Date:** October 2026  
**Audience:** Platform Administrators, Editorial Desk Staff, Systems Operations  

---

## 1. Purpose & Scope

The public contact portal (`POST /api/contact`) allows readers, contributors, institutions, and researchers to communicate directly with the 8bloggen editorial board. Submissions frequently contain user personal data (name, email address, inquiry context, referenced article URLs) as well as operational network metadata (`ipAddress`, `userAgent`).

This document defines the formal operational retention schedule, data minimization rules, privacy guidelines, and lifecycle procedures for all stored contact submissions.

---

## 2. Data Classification & Minimization

| Data Field | Classification | Operational Purpose | Public Exposure | Admin API Exposure |
|---|---|---|---|---|
| `name` | Personal Data | Identification of sender | Never | List & Detail views |
| `email` | Sensitive Personal Data | Editorial reply & verification | Never | List & Detail views |
| `reason` | Categorical Metadata | Workflow routing & triage | Never | List & Detail views |
| `articleUrl` | Operational Link | Context for corrections/fact-checking | Never | List & Detail views |
| `message` | User Content | Detailed inquiry narrative | Never | List (Preview only), Detail (Full) |
| `status` | System State | Workflow transition tracker | Never | List & Detail views |
| `ipAddress` | Network Metadata | Real-time rate limiting & bot defense | Never | Excluded from List & Normal UI |
| `userAgent` | Technical Metadata | Device/browser abuse telemetry | Never | Excluded from List & Normal UI |

### Data Minimization Directives:
1. **Zero Public Disclosure:** No public API or client bundle shall ever return stored contact documents.
2. **Strict List API Projections:** Network metadata (`ipAddress`, `userAgent`) is strictly excluded from list endpoints (`GET /api/admin/contact`) to prevent staff-wide overexposure.
3. **No Unsanitized HTML:** Messages are stored and rendered as raw plain text with line breaks preserved via CSS (`whitespace-pre-wrap`), forbidding `dangerouslySetInnerHTML`.
4. **Link Hardening:** Article URLs are strictly validated to allow only `http:` and `https:` schemes, and all external anchors must specify `target="_blank"` and `rel="noopener noreferrer"`.

---

## 3. Contact Message Status Lifecycle

Submissions transition through a controlled, minimal 4-stage lifecycle:

```
[ UNREAD ] ───▶ [ READ ] ───▶ [ RESOLVED ] ───▶ [ ARCHIVED ]
                   ▲                │
                   └────────────────┘ (Reopened if further review required)
```

1. **UNREAD:** New submission awaiting initial review by authorized platform staff.
2. **READ:** Message opened, triaged, or actively undergoing fact-checking or correspondence.
3. **RESOLVED:** Correction applied, query answered, or matter fully resolved.
4. **ARCHIVED:** Non-actionable, duplicate, or historical submission closed for reference.
5. **Reopened:** Messages in `RESOLVED` status may be transitioned back to `READ` if follow-up evidence or correspondence arrives.

---

## 4. Retention Schedule & Recommendations

### A. Unresolved Messages (`UNREAD`, `READ`)
- **Retention Period:** Retained indefinitely while actively under editorial review.
- **Rule:** Messages must **NEVER** be deleted by automated time-to-live (TTL) indexes while in `UNREAD` or `READ` status, to protect incoming reader corrections from silent loss.

### B. Resolved & Archived Messages (`RESOLVED`, `ARCHIVED`)
- **Recommended Retention Period:** **180 days** from date of resolution/archival.
- **Review Cycle:** Quarterly (every 90 days), an administrative audit script reviews records older than 180 days.
- **Exceptions:** Inquiries involving legal notifications, formal copyright/plagiarism disputes, or institutional licensing queries may be flagged and retained for audit preservation.

### C. Network Metadata (`ipAddress`, `userAgent`)
- **Assessment:** Application rate limiting (5 submissions per 10 minutes) operates in-memory at ingress via `express-rate-limit`. Cleartext storage of client IP addresses provides limited operational value after initial anti-spam defense.
- **Recommendation:**
  - In a future phase, truncate IP addresses (mask last octet, e.g. `192.168.1.0/24`) prior to storage, or purge network telemetry from database records 30 days post-creation.

---

## 5. Automated TTL vs. Manual/Scheduled Deletion

> [!WARNING]
> **Do NOT configure a generic MongoDB TTL index on `createdAt`** across the `ContactMessage` collection. An unconstrained TTL index will automatically delete unread or unresolved messages if staff are delayed in triaging them.

### Recommended Implementation (Post-Pilot):
Scheduled background maintenance job or administrative script executed via Node.js script:

```javascript
// Example Safe Retention Cleanup Script (Admin Run Only)
const cutoffDate = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);

const result = await ContactMessage.deleteMany({
  status: { $in: ["RESOLVED", "ARCHIVED", "resolved", "archived"] },
  updatedAt: { $lt: cutoffDate }
});
console.log(`Purged ${result.deletedCount} resolved contact messages older than 180 days.`);
```

---

## 6. Security, Access Control & Audit

- **Access Level:** Strictly restricted to Platform Administrators (`role: "admin"` or `isAdmin: true`).
- **Staff Exclusions:** Writers and non-admin moderators have no access to `/internal/contact` or `/api/admin/contact/*`.
- **Audit Logging:** Every status change records `updatedBy` (ObjectId of admin) and `lastStatusChangedAt` timestamp.
