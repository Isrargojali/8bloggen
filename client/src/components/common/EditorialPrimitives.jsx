// client/src/components/common/EditorialPrimitives.jsx

import React from "react";
import { Link } from "react-router-dom";
import { FaBookOpen } from "react-icons/fa";

/**
 * Editorial Eyebrow / Overline
 * 0.6875rem (11px), uppercase, 0.14em tracking, sans font.
 */
export function Eyebrow({ children, className = "", as: Component = "span" }) {
  return (
    <Component
      className={`editorial-eyebrow text-[var(--muted)] block ${className}`}
    >
      {children}
    </Component>
  );
}

/**
 * Section Header
 * Eyebrow + H2 + optional right-aligned element or link.
 */
export function SectionHeader({
  eyebrow,
  title,
  action,
  description,
  className = ""
}) {
  return (
    <div className={`pb-4 border-b border-[var(--line)] ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
        <div>
          {eyebrow && <Eyebrow className="mb-2">{eyebrow}</Eyebrow>}
          <h2 className="section-h2 font-semibold text-[var(--ink)]">
            {title}
          </h2>
          {description && (
            <p className="text-[15px] text-[var(--muted)] mt-1.5 max-w-[65ch] leading-relaxed">
              {description}
            </p>
          )}
        </div>
        {action && <div className="shrink-0 pt-1 sm:pt-0">{action}</div>}
      </div>
    </div>
  );
}

/**
 * Editorial Button Variants (Part C5)
 * Exactly two styles:
 * 1. Solid navy (primary)
 * 2. Quiet text link with arrow (secondary/text)
 * (Single blue accent reserved for primary action per context)
 */
export function EditorialButton({
  children,
  variant = "primary",
  to,
  href,
  onClick,
  type = "button",
  className = "",
  icon: Icon,
  ...props
}) {
  const baseClasses =
    "inline-flex items-center justify-center gap-2 text-[14.5px] font-medium transition-colors cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-[var(--accent)]";

  const variantClasses = {
    // Solid navy primary (C5)
    primary:
      "bg-[var(--ink)] hover:bg-black text-[var(--paper)] px-5 py-2.5 h-[44px] rounded-[4px]",
    // Accent blue button (reserved for primary search / context action)
    accent:
      "bg-[var(--accent)] hover:bg-[#1E40AF] text-white px-5 py-2.5 h-[44px] rounded-[4px]",
    // Quiet text link with arrow (C5)
    secondary:
      "bg-transparent text-[var(--ink)] hover:text-[var(--accent)] hover:underline underline-offset-4 p-0 h-auto",
    subtle:
      "bg-transparent text-[var(--ink)] hover:text-[var(--accent)] hover:underline underline-offset-4 p-0 h-auto",
    text:
      "bg-transparent text-[var(--ink)] hover:text-[var(--accent)] hover:underline underline-offset-4 p-0 h-auto"
  };

  const combinedClass = `${baseClasses} ${variantClasses[variant] || variantClasses.primary} ${className}`;

  if (to) {
    return (
      <Link to={to} className={combinedClass} {...props}>
        {Icon && <Icon className="text-xs shrink-0" aria-hidden="true" />}
        <span>{children}</span>
      </Link>
    );
  }

  if (href) {
    return (
      <a href={href} className={combinedClass} {...props}>
        {Icon && <Icon className="text-xs shrink-0" aria-hidden="true" />}
        <span>{children}</span>
      </a>
    );
  }

  return (
    <button type={type} onClick={onClick} className={combinedClass} {...props}>
      {Icon && <Icon className="text-xs shrink-0" aria-hidden="true" />}
      <span>{children}</span>
    </button>
  );
}

/**
 * Status Badge (Part C6)
 * Rendered as plain small text with a leading dot, not colored chips.
 * e.g. "· Oral sources" or "· Verified"
 */
export function StatusBadge({ type = "verified", text, className = "" }) {
  const label = text || (type === "oral" ? "Oral sources" : "Verified");
  return (
    <span className={`text-[12px] font-medium text-[var(--muted)] select-none ${className}`}>
      &middot; {label}
    </span>
  );
}

/**
 * Compact Inline Empty State
 * Clean editorial notice with hairline borders.
 */
export function CompactEmptyState({
  title = "No published references yet",
  description = "Be the first to document a regional reference topic for Gilgit-Baltistan with verifiable sources.",
  actionTo = "/workspace/articles/new",
  actionLabel = "Write the first article",
  className = ""
}) {
  return (
    <div
      className={`py-8 px-6 border-y border-[var(--line)] bg-[var(--paper)] rounded-[4px] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${className}`}
    >
      <div className="flex items-start gap-3.5">
        <div className="p-2.5 rounded-[4px] bg-[var(--line)]/50 text-[var(--muted)] shrink-0 mt-0.5">
          <FaBookOpen className="text-base" aria-hidden="true" />
        </div>
        <div>
          <h4 className="font-editorial text-[18px] font-semibold text-[var(--ink)] leading-snug">
            {title}
          </h4>
          <p className="text-[15px] text-[var(--muted)] mt-1 max-w-[60ch] leading-relaxed">
            {description}
          </p>
        </div>
      </div>
      {actionTo && actionLabel && (
        <EditorialButton
          to={actionTo}
          variant="primary"
          className="shrink-0 self-start sm:self-center"
        >
          {actionLabel}
        </EditorialButton>
      )}
    </div>
  );
}

/**
 * Ruled Divider
 */
export function EditorialRule({ strong = false, className = "" }) {
  return (
    <hr
      className={`border-0 border-t ${
        strong ? "border-[var(--line)]" : "border-[var(--line)]"
      } ${className}`}
    />
  );
}
