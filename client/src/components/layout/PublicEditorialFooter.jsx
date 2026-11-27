// client/src/components/layout/PublicEditorialFooter.jsx

import React from "react";
import { Link } from "react-router-dom";
import { CONTROLLED_TAXONOMY } from "../../constants/taxonomy";
import logoImg from "../../assets/logo.png";

export default function PublicEditorialFooter() {
  return (
    <footer
      role="contentinfo"
      className="bg-[var(--night)] text-[var(--night-text)] pt-16 sm:pt-20 pb-12 border-t border-[var(--night-line)]"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 space-y-12 sm:space-y-16">
        {/* Main 4-column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-14">
          {/* Brand Column (4 cols) */}
          <div className="md:col-span-12 lg:col-span-4 space-y-4">
            <Link
              to="/"
              className="inline-block group focus-visible:outline-2 focus-visible:outline-[var(--accent)] rounded-[2px]"
              aria-label="8bloggen homepage"
            >
              <div className="bg-[var(--paper)] px-3.5 py-1.5 rounded-[4px] border border-[var(--line)]/40 inline-flex items-center shadow-xs transition-opacity group-hover:opacity-90">
                <img src={logoImg} alt="8bloggen" className="h-8 w-auto object-contain" />
              </div>
            </Link>
            <p className="text-[14.5px] leading-relaxed text-[var(--night-muted)] max-w-sm">
              A regional reference encyclopedia documenting the history, places, languages, culture, and heritage of Gilgit&#x2011;Baltistan with verified sources.
            </p>
            <div className="text-[13px] text-[var(--night-muted)]/80 tabular-nums pt-1 select-none">
              <span>35.92° N &middot; 74.31° E</span>
            </div>
          </div>

          {/* Three Navigation Columns (8 cols) */}
          <div className="md:col-span-12 lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-6 lg:gap-8">
            {/* Column 1: Categories */}
            <div className="space-y-3.5">
              <h3 className="editorial-eyebrow text-[var(--night-text)]/90">
                Categories
              </h3>
              <ul className="space-y-2 text-[14.5px]">
                {CONTROLLED_TAXONOMY.map((cat) => (
                  <li key={cat.slug}>
                    <Link
                      to={`/category/${cat.slug}`}
                      className="text-[var(--night-muted)] hover:text-[var(--night-text)] hover:underline underline-offset-4 transition-colors block py-1 min-h-[32px] flex items-center"
                    >
                      {cat.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Column 2: Reference System */}
            <div className="space-y-3.5">
              <h3 className="editorial-eyebrow text-[var(--night-text)]/90">
                Reference System
              </h3>
              <ul className="space-y-2 text-[14.5px]">
                <li>
                  <Link
                    to="/search"
                    className="text-[var(--night-muted)] hover:text-[var(--night-text)] hover:underline underline-offset-4 transition-colors block py-1 min-h-[32px] flex items-center"
                  >
                    Search catalog
                  </Link>
                </li>
                <li>
                  <Link
                    to="/workspace"
                    className="text-[var(--night-muted)] hover:text-[var(--night-text)] hover:underline underline-offset-4 transition-colors block py-1 min-h-[32px] flex items-center"
                  >
                    Contributor workspace
                  </Link>
                </li>
                <li>
                  <Link
                    to="/blogs"
                    className="text-[var(--night-muted)] hover:text-[var(--night-text)] hover:underline underline-offset-4 transition-colors block py-1 min-h-[32px] flex items-center"
                  >
                    Community blogs
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 3: Editorial Integrity */}
            <div className="space-y-3.5">
              <h3 className="editorial-eyebrow text-[var(--night-text)]/90">
                Editorial Integrity
              </h3>
              <p className="text-[14px] leading-relaxed text-[var(--night-muted)]">
                Every published reference article undergoes source validation against published gazetteers, scholarly literature, and verified oral histories.
              </p>
              <div className="pt-2 text-[14px]">
                <a
                  href="/#verification"
                  className="text-[var(--night-muted)] hover:text-white hover:underline underline-offset-4 transition-colors inline-flex items-center gap-1.5"
                >
                  <span>How verification works</span>
                  <span aria-hidden="true">&rarr;</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar with Hairline Rule */}
        <div className="pt-8 border-t border-[var(--night-line)] flex flex-col sm:flex-row items-center justify-between gap-4 text-[13.5px] text-[var(--night-muted)]">
          <p className="text-center sm:text-left leading-normal">
            &copy; 2026 8bloggen &middot; Regional reference documentation published under an open regional archive licence.
          </p>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-6 gap-y-2 text-[13.5px]">
            <Link to="/about" className="hover:text-[var(--night-text)] transition-colors py-1">
              About
            </Link>
            <Link to="/contact" className="hover:text-[var(--night-text)] transition-colors py-1">
              Contact
            </Link>
            <Link to="/blogs" className="hover:text-[var(--night-text)] transition-colors py-1">
              Blogs archive
            </Link>
            {/* <a
              href="/sitemap.xml"
              className="hover:text-[var(--night-text)] transition-colors py-1"
            >
              Sitemap
            </a> */}
            {/* <Link
              to="/admin/login"
              className="text-[var(--night-muted)]/60 hover:text-[var(--night-text)] transition-colors py-1"
              title="Editorial Review Desk & Admin Access"
            >
              Admin
            </Link>
            <a
              href="/sitemap.xml"
              className="hover:text-[var(--night-text)] transition-colors py-1"
            >
              Sitemap
            </a> */}
            {/* <Link
              to="/admin/login"
              className="text-[var(--night-muted)]/60 hover:text-[var(--night-text)] transition-colors py-1"
              title="Editorial Review Desk & Admin Access"
            >
              Admin
            </Link> */}
          </div>
        </div>
      </div>
    </footer>
  );
}
