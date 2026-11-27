// client/src/components/common/Modal.jsx

import React, { useEffect, useRef } from "react";
import { FaTimes } from "react-icons/fa";

const SIZE_CLASSES = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
  "2xl": "max-w-5xl",
  full: "max-w-[96vw] max-h-[96vh]"
};

/**
 * Shared Accessible Modal Primitive
 */
export default function Modal({
  isOpen,
  onClose,
  title,
  description,
  size = "md",
  children,
  footer,
  closeOnBackdrop = true,
  className = "",
  variant = "default"
}) {
  const modalRef = useRef(null);
  const previousActiveElement = useRef(null);

  useEffect(() => {
    if (!isOpen) return;

    // Save active element for focus restoration on close
    previousActiveElement.current = document.activeElement;

    // Lock body scroll
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Escape key listener
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    // Focus the modal container
    if (modalRef.current) {
      modalRef.current.focus();
    }

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      if (previousActiveElement.current && previousActiveElement.current.focus) {
        previousActiveElement.current.focus();
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidthClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const titleId = title ? `modal-title-${title.replace(/\s+/g, "-").toLowerCase()}` : undefined;
  const descId = description ? `modal-desc-${title ? title.replace(/\s+/g, "-").toLowerCase() : "dialog"}` : undefined;

  const isAdmin = variant === "admin";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs overflow-y-auto animate-fadeIn"
      onClick={closeOnBackdrop ? onClose : undefined}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className={`w-full ${maxWidthClass} ${
          isAdmin
            ? "bg-[#131720] text-[#EAEDF1] border border-[#252A37] rounded-2xl shadow-2xl"
            : "bg-white rounded-lg shadow-2xl border border-slate-200"
        } overflow-hidden my-8 max-h-[90vh] flex flex-col focus:outline-hidden ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        {(title || onClose) && (
          <div
            className={`flex items-center justify-between px-6 py-4 shrink-0 ${
              isAdmin ? "border-b border-[#252A37]" : "border-b border-slate-200"
            }`}
          >
            <div>
              {title && (
                <h3
                  id={titleId}
                  className={
                    isAdmin
                      ? "text-lg font-medium text-[#EAEDF1] admin-heading-serif leading-snug"
                      : "text-lg font-semibold text-slate-900 leading-snug"
                  }
                >
                  {title}
                </h3>
              )}
              {description && (
                <p
                  id={descId}
                  className={isAdmin ? "text-xs text-[#93A1B5] mt-1" : "text-xs text-slate-500 mt-1"}
                >
                  {description}
                </p>
              )}
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className={`p-1.5 rounded-lg transition-colors ml-4 cursor-pointer ${
                  isAdmin
                    ? "text-[#93A1B5] hover:text-[#EAEDF1] hover:bg-[#181D26]"
                    : "text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                }`}
              >
                <FaTimes className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">{children}</div>

        {/* Footer */}
        {footer && (
          <div
            className={`px-6 py-4 shrink-0 flex items-center justify-end gap-3 ${
              isAdmin ? "bg-[#0F131B] border-t border-[#252A37]" : "bg-slate-50 border-t border-slate-200"
            }`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
