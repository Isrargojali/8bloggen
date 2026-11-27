// client/src/pages/public/NotFound.jsx

import React from "react";
import { Link } from "react-router-dom";
import SEO from "../../components/common/SEO";
import { CONTROLLED_TAXONOMY } from "../../constants/taxonomy";

export default function NotFound() {
  return (
    <div className="max-w-[760px] mx-auto px-4 sm:px-6 py-20 sm:py-28 text-center space-y-8">
      <SEO
        title="Page Not Found (404) | 8bloggen Reference"
        description="The requested page could not be found in the 8bloggen regional reference archive."
        noindex={true}
        robots="noindex, nofollow"
      />

      <span className="text-[12.5px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)] block">
        404 &middot; Reference Not Found
      </span>

      <h1 className="font-editorial text-[36px] sm:text-[44px] font-semibold text-[var(--color-ink)] leading-tight">
        This topic could not be located.
      </h1>

      <p className="text-[16px] sm:text-[17px] text-[var(--color-text)] max-w-lg mx-auto leading-relaxed">
        The reference article, category archive, or document you are looking for does not exist or may have been relocated.
      </p>

      <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
        <Link
          to="/"
          className="px-5 py-2.5 bg-[var(--color-brand)] hover:bg-[var(--color-brand-hover)] text-white text-[14.5px] font-medium rounded-[4px] transition-colors"
        >
          Explore Reference Catalog
        </Link>
        <Link
          to="/search"
          className="px-5 py-2.5 border border-[var(--color-border-strong)] text-[var(--color-ink)] hover:border-[var(--color-ink)] text-[14.5px] font-medium rounded-[4px] transition-colors"
        >
          Search Archive &rarr;
        </Link>
      </div>

      <div className="pt-10 border-t border-[var(--color-border)] space-y-4">
        <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)] block">
          Browse Controlled Reference Categories
        </span>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {CONTROLLED_TAXONOMY.map((cat) => (
            <Link
              key={cat.slug}
              to={`/category/${cat.slug}`}
              className="px-3 py-1.5 rounded-[4px] bg-[var(--color-surface)] border border-[var(--color-border)] text-[13.5px] font-medium text-[var(--color-ink)] hover:border-[var(--color-brand)] hover:text-[var(--color-brand)] transition-colors"
            >
              {cat.name}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
