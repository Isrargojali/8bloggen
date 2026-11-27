// client/src/features/articles/utils/statusConfig.js

export const STATUS_CONFIG = {
  DRAFT: {
    label: "Draft",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
    dotClass: "bg-slate-500",
    description: "Saved locally. Visible only to you."
  },
  SUBMITTED: {
    label: "Submitted",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-300",
    dotClass: "bg-amber-500",
    description: "Waiting for editorial and source checks."
  },
  AUTOMATED_CHECK: {
    label: "Checking sources",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-300",
    dotClass: "bg-indigo-500",
    description: "Automated verification pipeline in progress."
  },
  NEEDS_CHANGES: {
    label: "Changes requested",
    badgeClass: "bg-orange-50 text-orange-800 border-orange-300",
    dotClass: "bg-orange-500",
    description: "Editorial team requested adjustments."
  },
  MODERATOR_REVIEW: {
    label: "In review",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-300",
    dotClass: "bg-blue-500",
    description: "Under active editorial evaluation."
  },
  PUBLISHED: {
    label: "Published",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-300",
    dotClass: "bg-emerald-600",
    description: "Publicly indexed in regional reference catalog."
  },
  ARCHIVED: {
    label: "Archived",
    badgeClass: "bg-zinc-100 text-zinc-600 border-zinc-300",
    dotClass: "bg-zinc-400",
    description: "Archived historical record."
  },
  REJECTED: {
    label: "Not approved",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-300",
    dotClass: "bg-rose-500",
    description: "This article was not approved by editorial moderation."
  }
};

export function getStatusLabel(status) {
  if (!status) return "Draft";
  const upper = status.toUpperCase();
  return STATUS_CONFIG[upper]?.label || status;
}

export function getStatusBadgeConfig(status) {
  if (!status) return STATUS_CONFIG.DRAFT;
  const upper = status.toUpperCase();
  return STATUS_CONFIG[upper] || STATUS_CONFIG.DRAFT;
}
