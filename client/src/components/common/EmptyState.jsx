// client/src/components/common/EmptyState.jsx

import React from "react";
import { FaInbox } from "react-icons/fa";

/**
 * Shared Empty State Primitive
 */
export default function EmptyState({
  title = "No items found",
  description = "There are no records matching your current filter.",
  icon: Icon = FaInbox,
  action,
  className = ""
}) {
  return (
    <div className={`text-center py-12 px-4 rounded-lg border-2 border-dashed border-slate-200 bg-slate-50/50 ${className}`}>
      {Icon && (
        <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h3 className="text-base font-semibold text-slate-800">{title}</h3>
      {description && <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
