// client/src/features/articles/components/sources/SourceCard.jsx

import React from "react";
import { FaGlobe, FaUserFriends, FaEdit, FaTrash, FaCheckCircle, FaUserClock, FaExternalLinkAlt } from "react-icons/fa";

export default function SourceCard({
  source,
  onEdit,
  onRemove,
  disabled = false
}) {
  const isWeb = source.type === "web";

  // Check completeness based on model requirements
  const isComplete = isWeb
    ? Boolean(source.title && source.url)
    : Boolean(source.personName && source.role);

  return (
    <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-2xs hover:border-slate-300 transition-all">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`p-2.5 rounded-lg shrink-0 mt-0.5 ${
              isWeb ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-800"
            }`}
            aria-hidden="true"
          >
            {isWeb ? <FaGlobe className="text-sm" /> : <FaUserFriends className="text-sm" />}
          </div>

          <div className="min-w-0">
            {/* Source Type Badge */}
            <span
              className={`inline-block px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase rounded-md mb-1.5 ${
                isWeb
                  ? "bg-blue-100 text-blue-800"
                  : "bg-amber-100 text-amber-900"
              }`}
            >
              {isWeb ? "Web Source" : "Oral / Local Source"}
            </span>

            {/* Source Title or Person Name */}
            <h4 className="text-sm font-bold text-slate-900 truncate">
              {isWeb ? source.title || "Untitled Web Source" : source.personName || "Unnamed Informant"}
            </h4>

            {/* Secondary line: Publisher/Author or Person Role */}
            <p className="text-xs text-slate-600 mt-0.5 line-clamp-1">
              {isWeb ? (
                <>
                  {source.publisher && <span className="font-medium text-slate-700">{source.publisher}</span>}
                  {source.publisher && source.author && " • "}
                  {source.author && <span>{source.author}</span>}
                </>
              ) : (
                <>
                  <span className="font-medium text-slate-800">{source.role}</span>
                  {source.location && <span> — {source.location}</span>}
                </>
              )}
            </p>

            {/* URL or Interview details */}
            {isWeb && source.url && (
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 hover:underline mt-1 truncate max-w-full"
              >
                <span className="truncate">{source.url}</span>
                <FaExternalLinkAlt className="text-[10px] shrink-0" aria-hidden="true" />
              </a>
            )}

            {!isWeb && (
              <p className="text-[11px] text-slate-500 mt-1">
                {source.interviewDate && `Interviewed: ${source.interviewDate}`}
                {source.notes && ` • Notes: ${source.notes}`}
              </p>
            )}

            {/* Status indicator: human-readable */}
            <div className="mt-2.5 flex items-center gap-1.5">
              {isWeb ? (
                isComplete ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    <FaCheckCircle className="text-[10px]" aria-hidden="true" />
                    Source details complete
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-red-700 bg-red-50 px-2 py-0.5 rounded-full border border-red-200">
                    Missing required fields
                  </span>
                )
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                  <FaUserClock className="text-[10px]" aria-hidden="true" />
                  Moderator review required
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        {!disabled && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(source)}
              className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-slate-100 transition"
              aria-label={`Edit ${isWeb ? "web source " + source.title : "oral source " + source.personName}`}
              title="Edit source"
            >
              <FaEdit className="text-xs" />
            </button>
            <button
              type="button"
              onClick={() => onRemove(source.sourceId)}
              className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
              aria-label={`Remove ${isWeb ? "web source " + source.title : "oral source " + source.personName}`}
              title="Remove source"
            >
              <FaTrash className="text-xs" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
