// client/src/features/articles/components/ArticleStatusBadge.jsx

import React from "react";
import { getStatusBadgeConfig } from "../utils/statusConfig";

export default function ArticleStatusBadge({ status, size = "md", className = "" }) {
  const config = getStatusBadgeConfig(status);

  const sizeClasses = {
    sm: "px-2 py-0.5 text-xs font-medium",
    md: "px-2.5 py-1 text-xs font-semibold",
    lg: "px-3 py-1.5 text-sm font-semibold"
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${config.badgeClass} ${sizeClasses[size] || sizeClasses.md} ${className}`}
      role="status"
      aria-label={`Status: ${config.label}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dotClass}`} aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  );
}
