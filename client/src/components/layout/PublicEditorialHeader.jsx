// client/src/components/layout/PublicEditorialHeader.jsx

import React, { useContext, useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import { FaSearch, FaPenNib, FaBars, FaTimes } from "react-icons/fa";
import { CONTROLLED_TAXONOMY } from "../../constants/taxonomy";
import logoImg from "../../assets/logo.png";

export default function PublicEditorialHeader() {
  const { user, logout } = useContext(AuthContext);
  const location = useLocation();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [heroSearchVisible, setHeroSearchVisible] = useState(false);
  const mobileMenuRef = useRef(null);

  const isHomepage = location.pathname === "/";

  // Sticky header shadow on scroll
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // IntersectionObserver to hide header search on homepage when hero search is in view
  useEffect(() => {
    if (!isHomepage) {
      setHeroSearchVisible(false);
      return;
    }

    const heroSearchEl = document.getElementById("hero-search");
    if (!heroSearchEl) {
      setHeroSearchVisible(false);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setHeroSearchVisible(entry.isIntersecting);
      },
      { threshold: 0.1 }
    );

    observer.observe(heroSearchEl);
    return () => observer.disconnect();
  }, [isHomepage]);

  // Mobile menu keyboard accessibility & scroll lock
  useEffect(() => {
    if (!mobileMenuOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      setMobileMenuOpen(false);
    }
  };

  const showHeaderSearch = !isHomepage || !heroSearchVisible;

  return (
    <header
      role="banner"
      className={`sticky top-0 z-40 bg-[var(--paper)] border-b border-[var(--line)] transition-shadow duration-200 ${isScrolled ? "shadow-[var(--shadow-header-scroll)]" : ""
        }`}
    >
      {/* Row 1: Primary Masthead (64px) */}
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between h-[64px] gap-4">
          {/* Left: Brand Logo & Editorial Descriptor */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/"
              className="flex items-center gap-3.5 group focus-visible:outline-2 focus-visible:outline-[var(--accent)] rounded-[2px]"
              aria-label="8bloggen homepage"
            >
              <img
                src={logoImg}
                alt="8bloggen"
                className="h-9 sm:h-10 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
              />
              {/* <span className="hidden sm:inline-block text-[13.5px] font-medium text-[var(--muted)] pl-3.5 border-l border-[var(--line)] select-none leading-tight">
                Gilgit&#x2011;Baltistan Reference
              </span> */}
            </Link>
          </div>

          {/* Center/Right: Compact Search Field (max 320px) on non-home pages */}
          <div
            className={`hidden md:flex flex-1 justify-end max-w-[320px] transition-opacity duration-200 ${showHeaderSearch ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
              }`}
          >
            <form
              role="search"
              aria-label="Search 8bloggen catalog"
              onSubmit={handleSearchSubmit}
              className="relative w-full"
            >
              <label htmlFor="header-search-input" className="sr-only">
                Search 8bloggen catalog
              </label>
              <input
                id="header-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search catalog..."
                className="w-full text-[14px] rounded-[4px] border border-[var(--line)] bg-white pl-8 pr-3 py-1.5 text-[var(--ink)] placeholder-[var(--muted)] focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 transition-all"
              />
              <FaSearch
                className="absolute left-2.5 top-2.5 text-[var(--muted)] text-[12px] pointer-events-none"
                aria-hidden="true"
              />
            </form>
          </div>

          {/* Right Actions: Restrained Editorial Hierarchy */}
          <div className="hidden md:flex items-center gap-5 text-[15px] font-medium">
            <Link
              to="/blogs"
              className="text-[var(--ink)] hover:text-[var(--accent)] transition-colors"
            >
              Community Blogs
            </Link>

            <Link
              to="/workspace/articles/new"
              className="inline-flex items-center gap-1.5 text-[var(--ink)] hover:text-[var(--accent)] transition-colors"
            >
              <FaPenNib className="text-[12px] text-[var(--muted)]" aria-hidden="true" />
              <span>Write</span>
            </Link>

            <span className="w-px h-4 bg-[var(--line)]" aria-hidden="true" />

            {user ? (
              <div className="flex items-center gap-4">
                <Link
                  to="/workspace"
                  className="text-[var(--ink)] hover:text-[var(--accent)] transition-colors"
                >
                  Workspace
                </Link>
                {user.role === "admin" || user.isAdmin ? (
                  <Link
                    to="/internal"
                    className="text-[13px] font-medium text-[var(--ink)] hover:text-[var(--accent)] border border-[var(--line)] px-2.5 py-1 rounded-[4px] transition-colors"
                  >
                    Admin Desk
                  </Link>
                ) : user.role === "moderator" ? (
                  <Link
                    to="/internal/moderation"
                    className="text-[13px] font-medium text-[var(--ink)] hover:text-[var(--accent)] border border-[var(--line)] px-2.5 py-1 rounded-[4px] transition-colors"
                  >
                    Review Desk
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={logout}
                  className="text-[var(--muted)] hover:text-[var(--ink)] text-[14px] cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <Link
                  to="/login"
                  className="text-[var(--ink)] hover:text-[var(--accent)] transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex items-center justify-center px-4 h-[38px] rounded-[4px] bg-[var(--ink)] hover:bg-black text-[var(--paper)] font-medium text-[14px] transition-colors"
                >
                  Join
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Masthead Actions (<768px): wordmark + Join + menu button, 44px touch targets */}
          <div className="flex md:hidden items-center gap-2">
            {!user && (
              <Link
                to="/signup"
                className="inline-flex items-center justify-center px-3.5 h-[38px] rounded-[4px] bg-[var(--ink)] text-[var(--paper)] text-[14px] font-medium"
              >
                Join
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="w-11 h-11 flex items-center justify-center text-[var(--ink)] hover:text-[var(--accent)] rounded-[4px] border border-transparent hover:border-[var(--line)]"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation-sheet"
            >
              {mobileMenuOpen ? (
                <FaTimes className="text-lg" aria-hidden="true" />
              ) : (
                <FaBars className="text-lg" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: Category Taxonomy Navigation (48px) with Horizontal Edge Fades on Mobile */}
      <nav
        aria-label="Categories"
        className="border-t border-[var(--line)] bg-[var(--paper)] relative overflow-hidden"
      >
        {/* Subtle mobile edge fade indicators */}
        <div aria-hidden="true" className="sm:hidden pointer-events-none absolute left-0 top-0 bottom-0 w-4 bg-gradient-to-r from-[var(--paper)] to-transparent z-10" />
        <div aria-hidden="true" className="sm:hidden pointer-events-none absolute right-0 top-0 bottom-0 w-4 bg-gradient-to-l from-[var(--paper)] to-transparent z-10" />

        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none]">
          <ul className="flex items-center gap-6 sm:gap-8 lg:gap-10 h-[48px] text-[14.5px] font-medium whitespace-nowrap min-w-max">
            {CONTROLLED_TAXONOMY.map((cat) => {
              const isActive = location.pathname === `/category/${cat.slug}`;
              return (
                <li key={cat.slug} className="h-full flex items-center">
                  <Link
                    to={`/category/${cat.slug}`}
                    aria-current={isActive ? "page" : undefined}
                    className={`relative h-full flex items-center gap-1.5 transition-colors text-[var(--ink)] hover:text-[var(--accent)] group focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${isActive ? "text-[var(--ink)] font-semibold" : ""
                      }`}
                  >
                    <span className="text-[var(--gold)] text-[13px] font-medium tabular-nums select-none" aria-hidden="true">
                      {cat.num}
                    </span>
                    <span>{cat.name}</span>
                    {/* 2px ink underline on hover/active */}
                    <span
                      className={`absolute bottom-0 left-0 right-0 h-[2px] transition-opacity duration-150 ${isActive
                        ? "bg-[var(--ink)] opacity-100"
                        : "bg-[var(--ink)] opacity-0 group-hover:opacity-100"
                        }`}
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {/* Mobile Navigation Sheet */}
      {mobileMenuOpen && (
        <div
          id="mobile-navigation-sheet"
          ref={mobileMenuRef}
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="md:hidden border-t border-[var(--line)] bg-[var(--paper)] p-5 space-y-6 shadow-lg max-h-[calc(100vh-64px)] overflow-y-auto"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[var(--line)]">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5"
              aria-label="8bloggen homepage"
            >
              <img src={logoImg} alt="8bloggen" className="h-8 w-auto object-contain" />
              <span className="text-[12px] font-medium text-[var(--muted)]">Gilgit&#x2011;Baltistan Reference</span>
            </Link>
          </div>

          <form
            role="search"
            aria-label="Search reference catalog"
            onSubmit={handleSearchSubmit}
            className="relative"
          >
            <label htmlFor="mobile-search-input" className="sr-only">
              Search reference catalog
            </label>
            <input
              id="mobile-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search places, people, languages..."
              className="w-full h-[48px] text-[15px] rounded-[4px] border border-[var(--line)] bg-white pl-10 pr-3 text-[var(--ink)] focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
            />
            <FaSearch
              className="absolute left-3.5 top-4 text-[var(--muted)] text-[14px] pointer-events-none"
              aria-hidden="true"
            />
          </form>

          <div className="space-y-1">
            <span className="editorial-eyebrow text-[var(--muted)] block px-1 mb-2">
              Reference Categories
            </span>
            <div className="divide-y divide-[var(--line)]">
              {CONTROLLED_TAXONOMY.map((cat) => (
                <Link
                  key={cat.slug}
                  to={`/category/${cat.slug}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between py-3 px-2 text-[15px] text-[var(--ink)] font-medium hover:text-[var(--accent)] transition-colors min-h-[44px]"
                >
                  <span className="flex items-center gap-2.5">
                    <span className="text-[13px] text-[var(--gold)] font-medium tabular-nums" aria-hidden="true">{cat.num}</span>
                    <span>{cat.name}</span>
                  </span>
                  <span className="text-[var(--muted)] text-[13px]" aria-hidden="true">&rarr;</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--line)] space-y-3">
            <Link
              to="/blogs"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center py-2.5 px-2 text-[15px] text-[var(--ink)] font-medium hover:text-[var(--accent)] min-h-[44px]"
            >
              Community Blogs
            </Link>
            <Link
              to="/workspace/articles/new"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 py-2.5 px-2 text-[15px] text-[var(--ink)] font-medium hover:text-[var(--accent)] min-h-[44px]"
            >
              <FaPenNib className="text-xs text-[var(--muted)]" aria-hidden="true" />
              <span>Write an Article</span>
            </Link>

            {user ? (
              <div className="pt-3 border-t border-[var(--line)] space-y-2">
                <Link
                  to="/workspace"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center py-2 px-2 text-[15px] text-[var(--ink)] font-semibold min-h-[44px]"
                >
                  Contributor Workspace
                </Link>
                {user.role === "admin" || user.isAdmin ? (
                  <Link
                    to="/internal"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center py-2 px-2 text-[14px] text-[var(--ink)] hover:text-[var(--accent)] font-medium min-h-[44px]"
                  >
                    Admin Desk
                  </Link>
                ) : user.role === "moderator" ? (
                  <Link
                    to="/internal/moderation"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center py-2 px-2 text-[14px] text-[var(--ink)] hover:text-[var(--accent)] font-medium min-h-[44px]"
                  >
                    Review Desk
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                  }}
                  className="flex items-center w-full text-left py-2 px-2 text-[14px] text-red-700 font-medium min-h-[44px] cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="space-y-3 pt-3">
                <div className="flex gap-3">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 flex items-center justify-center h-[44px] rounded-[4px] border border-[var(--line)] text-[var(--ink)] text-[15px] font-medium hover:bg-black/5"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 flex items-center justify-center h-[44px] rounded-[4px] bg-[var(--ink)] text-[var(--paper)] text-[15px] font-medium hover:bg-black"
                  >
                    Join
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
