// client/src/components/layout/PublicEditorialLayout.jsx

import React from "react";
import { useLocation, Link } from "react-router-dom";
import PublicEditorialHeader from "./PublicEditorialHeader";
import PublicEditorialFooter from "./PublicEditorialFooter";
import logoImg from "../../assets/logo.png";

export default function PublicEditorialLayout({ children }) {
  const location = useLocation();
  const isAuthPage =
    location.pathname === "/login" ||
    location.pathname === "/admin/login" ||
    location.pathname === "/admin/signup" ||
    location.pathname === "/auth" ||
    location.pathname === "/signup" ||
    location.pathname === "/reset-password";

  return (
    <div className="min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)] font-ui antialiased selection:bg-[var(--accent)]/15 selection:text-[var(--ink)]">
      {/* WCAG Skip to Main Content Link (F2) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[var(--ink)] focus:text-[var(--paper)] focus:rounded-[4px] focus:shadow-md focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
      >
        Skip to main content
      </a>

      {/* Simplified Auth Shell Header (R5) or Standard Editorial Masthead */}
      {isAuthPage ? (
        <header
          role="banner"
          className="border-b border-[var(--line)] bg-[var(--paper)] py-4 px-4 sm:px-6 lg:px-8"
        >
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-3 no-underline group focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-2 rounded-[2px]"
              aria-label="8bloggen homepage"
            >
              <img
                src={logoImg}
                alt="8bloggen"
                className="h-8 sm:h-9 w-auto object-contain transition-transform group-hover:scale-[1.02]"
              />
              {/* <span className="hidden sm:inline text-xs text-[var(--muted)] font-normal tracking-wide pl-3 border-l border-[var(--line)]">
                Reference Encyclopedia
              </span> */}
            </Link>
          </div>
        </header>
      ) : (
        <PublicEditorialHeader />
      )}

      {/* Main Content Landmark */}
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none flex flex-col">
        {children}
      </main>

      {/* Simplified Auth Shell Footer (R5) or Standard Deep-Ink Footer */}
      {isAuthPage ? (
        <footer
          role="contentinfo"
          className="py-6 px-4 text-center text-xs text-[var(--muted)] border-t border-[var(--line)] bg-[var(--paper)]"
        >
          <p>
            &copy; 2026 8bloggen &middot;{" "}
            <Link
              to="/"
              className="text-[var(--muted)] hover:text-[var(--ink)] underline underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-2 rounded-[2px]"
            >
              Return to homepage
            </Link>
          </p>
        </footer>
      ) : (
        <PublicEditorialFooter />
      )}
    </div>
  );
}
