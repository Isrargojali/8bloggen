// client/src/components/common/Pagination.jsx

import React from "react";
import { FaChevronLeft, FaChevronRight } from "react-icons/fa";

/**
 * Shared Accessible Pagination Component
 */
export default function Pagination({
  page = 1,
  totalPages = 1,
  total,
  itemLabel = "items",
  onPageChange,
  className = ""
}) {
  if (totalPages <= 1) return null;

  return (
    <div
      className={`flex flex-col sm:flex-row items-center justify-between gap-4 py-4 px-2 border-t border-slate-200 text-sm ${className}`}
      aria-label="Pagination Navigation"
    >
      <div className="text-slate-600 font-medium">
        Page <span className="font-semibold text-slate-900">{page}</span> of{" "}
        <span className="font-semibold text-slate-900">{totalPages}</span>
        {typeof total === "number" && (
          <span className="text-slate-500 ml-1.5">
            ({total} total {itemLabel})
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="Previous page"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-xs font-medium cursor-pointer"
        >
          <FaChevronLeft className="w-3 h-3" />
          <span>Previous</span>
        </button>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          aria-label="Next page"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-xs font-medium cursor-pointer"
        >
          <span>Next</span>
          <FaChevronRight className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
