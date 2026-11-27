// client/src/components/common/LoadingState.jsx

import React from "react";

/**
 * Shared Loading State & Spinner
 */
export default function LoadingState({ message = "Loading...", className = "" }) {
  return (
    <div className={`flex flex-col items-center justify-center py-12 text-slate-500 gap-3 ${className}`}>
      <span className="w-6 h-6 border-2 border-slate-300 border-t-blue-600 rounded-full animate-spin" />
      <span className="text-xs font-medium tracking-wide">{message}</span>
    </div>
  );
}
