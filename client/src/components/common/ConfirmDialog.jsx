// client/src/components/common/ConfirmDialog.jsx

import React from "react";
import Modal from "./Modal";
import { FaExclamationTriangle, FaInfoCircle } from "react-icons/fa";

/**
 * Shared Destructive / Informational Confirmation Dialog
 */
export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = "Are you sure?",
  message = "This action cannot be undone.",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger", // "danger" | "warning" | "primary"
  loading = false,
  children
}) {
  const toneButtonClasses = {
    danger: "bg-red-600 hover:bg-red-700 text-white focus-visible:ring-red-500",
    warning: "bg-amber-600 hover:bg-amber-700 text-white focus-visible:ring-amber-500",
    primary: "bg-blue-600 hover:bg-blue-700 text-white focus-visible:ring-blue-500"
  };

  const toneIcon = tone === "danger" || tone === "warning" ? (
    <div className={`p-3 rounded-full shrink-0 ${tone === "danger" ? "bg-red-100 text-red-600" : "bg-amber-100 text-amber-600"}`}>
      <FaExclamationTriangle className="w-5 h-5" />
    </div>
  ) : (
    <div className="p-3 rounded-full shrink-0 bg-blue-100 text-blue-600">
      <FaInfoCircle className="w-5 h-5" />
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={loading ? undefined : onClose}
      size="sm"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors disabled:opacity-50 flex items-center gap-2 cursor-pointer ${
              toneButtonClasses[tone] || toneButtonClasses.danger
            }`}
          >
            {loading && <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-4">
        {toneIcon}
        <div>
          <h4 className="text-base font-semibold text-slate-900 leading-snug">{title}</h4>
          <p className="text-sm text-slate-600 mt-1 leading-relaxed">{message}</p>
          {children && <div className="mt-3">{children}</div>}
        </div>
      </div>
    </Modal>
  );
}
