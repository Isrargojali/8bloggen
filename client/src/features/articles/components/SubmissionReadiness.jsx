// client/src/features/articles/components/SubmissionReadiness.jsx

import React from "react";
import { FaCheck, FaTimes, FaPaperPlane, FaSave, FaExclamationTriangle, FaBuilding, FaUser } from "react-icons/fa";

export default function SubmissionReadiness({
  title = "",
  categoryId = "",
  contentHTML = "",
  sources = [],
  status = "DRAFT",
  publishingAs = null,
  onSubmit,
  onSaveDraft,
  isSubmitting = false,
  isSaving = false,
  saveStatusText = "",
  serverErrors = []
}) {
  const hasTitle = Boolean(title && title.trim().length > 0);
  const hasCategory = Boolean(categoryId);

  // Content check: strip HTML tags and verify non-empty text
  const textContent = contentHTML ? contentHTML.replace(/<[^>]*>/g, "").trim() : "";
  const hasContent = Boolean(textContent.length > 20);

  const hasTwoSources = sources.length >= 2;

  // Check if all sources have their required fields
  const sourcesComplete = sources.every((s) => {
    if (s.type === "web") {
      return Boolean(s.title && s.url);
    }
    if (s.type === "oral") {
      return Boolean(s.personName && s.role);
    }
    return false;
  });

  const isReady = hasTitle && hasCategory && hasContent && hasTwoSources && sourcesComplete;

  const checklist = [
    {
      label: "Article title added",
      passed: hasTitle,
      hint: "Enter a descriptive title for this regional reference topic"
    },
    {
      label: "Controlled category selected",
      passed: hasCategory,
      hint: "Select one of the six Gilgit-Baltistan categories"
    },
    {
      label: "Article content written",
      passed: hasContent,
      hint: "Provide factual body content documenting the topic"
    },
    {
      label: "At least 2 sources attached",
      passed: hasTwoSources,
      hint: `${sources.length} of 2 required citations added`
    },
    {
      label: "Source details complete",
      passed: sources.length > 0 && sourcesComplete,
      hint: sources.length === 0 ? "Add web or oral sources" : "All source fields properly filled"
    }
  ];

  return (
    <div className="p-6 rounded-xl border border-slate-200 bg-white shadow-xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-slate-200">
        <div>
          <h4 className="text-sm font-bold text-slate-900">
            Submission Readiness Checklist
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Review requirements before submitting into the editorial review boundary.
          </p>
        </div>

        {/* Live saving indicator */}
        {saveStatusText && (
          <span className="text-xs text-slate-500 font-medium px-2.5 py-1 bg-slate-100 rounded-md">
            {saveStatusText}
          </span>
        )}
      </div>

      {/* Checklist items */}
      <ul className="space-y-2.5" aria-label="Article submission requirements">
        {checklist.map((item, index) => (
          <li key={index} className="flex items-start gap-2.5 text-xs">
            <span
              className={`mt-0.5 p-1 rounded-full text-[10px] shrink-0 ${
                item.passed
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-slate-100 text-slate-400"
              }`}
              aria-hidden="true"
            >
              {item.passed ? <FaCheck /> : <FaTimes />}
            </span>
            <div className="min-w-0">
              <span
                className={`font-semibold ${
                  item.passed ? "text-slate-800" : "text-slate-500"
                }`}
              >
                {item.label}
              </span>
              {!item.passed && (
                <p className="text-[11px] text-slate-400 mt-0.5">{item.hint}</p>
              )}
            </div>
          </li>
        ))}
      </ul>

      {/* Server Validation Errors if any */}
      {serverErrors && serverErrors.length > 0 && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 space-y-1" role="alert">
          <div className="flex items-center gap-1.5 font-bold text-red-900">
            <FaExclamationTriangle aria-hidden="true" />
            <span>Submission requirements not met:</span>
          </div>
          <ul className="list-disc list-inside space-y-0.5 pl-1">
            {serverErrors.map((err, i) => (
              <li key={i}>{err.message || err.code || "Validation error"}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Publishing As confirmation per Part 40 */}
      {publishingAs && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
          <span className="text-slate-500 font-medium">Publishing identity:</span>
          <span className="font-bold text-slate-900 inline-flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-md border border-slate-200 shadow-2xs">
            {publishingAs.isOrg ? (
              <FaBuilding className="text-blue-600 text-[11px]" aria-hidden="true" />
            ) : (
              <FaUser className="text-slate-500 text-[11px]" aria-hidden="true" />
            )}
            <span>{publishingAs.name}</span>
          </span>
        </div>
      )}

      {/* Action Buttons */}
      <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-slate-200">
        <button
          type="button"
          onClick={onSaveDraft}
          disabled={isSaving || isSubmitting}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition cursor-pointer"
        >
          <FaSave aria-hidden="true" />
          <span>{isSaving ? "Saving Draft..." : "Save Draft"}</span>
        </button>

        <button
          type="button"
          onClick={onSubmit}
          disabled={!isReady || isSubmitting || isSaving}
          className={`inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-bold rounded-lg transition shadow-xs cursor-pointer ${
            isReady && !isSubmitting
              ? "bg-blue-600 hover:bg-blue-700 text-white"
              : "bg-slate-200 text-slate-400 cursor-not-allowed"
          }`}
          title={
            isReady
              ? "Submit this article for editorial review"
              : "Complete all checklist items to submit"
          }
        >
          <FaPaperPlane aria-hidden="true" />
          <span>
            {isSubmitting
              ? "Submitting..."
              : status === "NEEDS_CHANGES"
              ? "Save & Resubmit Article"
              : "Submit for Review"}
          </span>
        </button>
      </div>

      {!isReady && (
        <p className="text-[11px] text-slate-400 text-center">
          Draft saving is always available. You can save with zero sources and continue writing at any time.
        </p>
      )}
    </div>
  );
}
