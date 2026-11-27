// client/src/components/layout/InternalModeratorLayout.jsx

import React, { useContext, useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import {
  HiOutlineViewGrid,
  HiOutlineClipboardCheck,
  HiOutlineOfficeBuilding,
  HiOutlineUsers,
  HiOutlineCollection,
  HiOutlineSpeakerphone,
  HiOutlineMail,
  HiOutlineLogout,
  HiOutlineExternalLink,
  HiOutlineMenuAlt2,
  HiOutlineX
} from "react-icons/hi";

export default function InternalModeratorLayout({ children }) {
  const { user, logout } = useContext(AuthContext);
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Handle body scroll lock when mobile menu is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  // Handle ESC key to close mobile menu
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const isOverviewActive = location.pathname === "/internal";
  const isQueueActive = location.pathname.startsWith("/internal/moderation");
  const isOrganizationsActive = location.pathname.startsWith("/internal/organizations");
  const isUsersActive = location.pathname.startsWith("/internal/users");
  const isPlansActive = location.pathname.startsWith("/internal/plans");
  const isAdvertisingActive = location.pathname.startsWith("/internal/advertising");
  const isContactActive = location.pathname.startsWith("/internal/contact");

  const isAdmin = user?.role === "admin" || user?.isAdmin === true;

  const navItems = [
    {
      name: "Overview",
      href: "/internal",
      icon: HiOutlineViewGrid,
      isActive: isOverviewActive
    },
    {
      name: "Review Queue",
      href: "/internal/moderation",
      icon: HiOutlineClipboardCheck,
      isActive: isQueueActive
    },
    ...(isAdmin
      ? [
          {
            name: "Organizations",
            href: "/internal/organizations",
            icon: HiOutlineOfficeBuilding,
            isActive: isOrganizationsActive
          },
          {
            name: "Users",
            href: "/internal/users",
            icon: HiOutlineUsers,
            isActive: isUsersActive
          },
          {
            name: "Plans & Quotas",
            href: "/internal/plans",
            icon: HiOutlineCollection,
            isActive: isPlansActive
          },
          {
            name: "Advertising",
            href: "/internal/advertising",
            icon: HiOutlineSpeakerphone,
            isActive: isAdvertisingActive
          },
          {
            name: "Contact Inbox",
            href: "/internal/contact",
            icon: HiOutlineMail,
            isActive: isContactActive
          }
        ]
      : [])
  ];

  return (
    <div className="admin-root min-h-screen flex flex-col min-[1200px]:flex-row antialiased selection:bg-[#F4A125] selection:text-[#0B0D14]">
      {/* ------------------------------------------------------------- */}
      {/* DESKTOP LEFT RAIL (>= 1200px Viewport)                        */}
      {/* ------------------------------------------------------------- */}
      <aside
        className="hidden min-[1200px]:flex w-[256px] shrink-0 bg-[var(--admin-shell)] border-r border-[var(--admin-border)] flex-col h-screen sticky top-0 z-30"
        aria-label="Admin Navigation Rail"
      >
        {/* Brand Region (56px) */}
        <div className="h-[56px] flex items-center px-5 border-b border-[var(--admin-border)]">
          <Link to="/internal" className="flex items-center space-x-3 group">
            <div className="w-8 h-8 rounded-[8px] bg-[var(--admin-icon-surface)] border border-[var(--admin-border)] flex items-center justify-center font-bold text-[var(--admin-accent)] text-sm tracking-wider group-hover:border-[var(--admin-accent)]/50 transition-colors">
              8B
            </div>
            <div>
              <span className="font-semibold text-sm tracking-tight text-[var(--admin-text)] block">
                8bloggen
              </span>
              <span className="text-[10px] uppercase font-medium tracking-wider text-[var(--admin-muted)] block -mt-0.5">
                Admin Panel
              </span>
            </div>
          </Link>
        </div>

        {/* Rail Navigation Area (16px top spacing) */}
        <div className="flex-1 overflow-y-auto px-3 pt-4 pb-4 flex flex-col justify-between">
          <div>
            <div className="px-3 mb-2 text-[11px] leading-[16px] font-medium uppercase tracking-wider text-[var(--admin-muted)]">
              Admin Panel
            </div>
            <nav className="flex flex-col gap-2" aria-label="Desktop primary navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    aria-current={item.isActive ? "page" : undefined}
                    className={`min-h-[40px] px-3 py-2 rounded-[12px] flex items-center gap-3 text-[14px] leading-[20px] font-medium transition-colors cursor-pointer ${
                      item.isActive
                        ? "bg-[var(--admin-selected)] text-[var(--admin-accent)] font-semibold"
                        : "text-[var(--admin-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-surface)]"
                    }`}
                  >
                    <Icon className="text-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.name}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Rail Bottom Utility: Identity, Workspace, Sign Out */}
          <div className="pt-4 border-t border-[var(--admin-border)] flex flex-col gap-1">
            {/* Identity badge */}
            <div className="px-3 py-2 rounded-[8px] bg-[var(--admin-surface)] border border-[var(--admin-border)] mb-1">
              <div className="text-[13px] leading-[18px] font-medium text-[var(--admin-text)] truncate">
                {user?.name || "Moderator"}
              </div>
              <div className="text-[11px] leading-[16px] font-medium uppercase text-[var(--admin-muted)] truncate">
                {user?.role || "Moderator"}
              </div>
            </div>

            <Link
              to="/workspace"
              className="min-h-[40px] px-3 py-2 rounded-[12px] flex items-center gap-3 text-[13px] leading-[20px] font-medium text-[var(--admin-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-surface)] transition-colors cursor-pointer"
              title="Switch to Contributor Workspace"
            >
              <HiOutlineExternalLink className="text-[18px] shrink-0" aria-hidden="true" />
              <span className="truncate">Contributor Workspace</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[40px] px-3 py-2 rounded-[12px] flex items-center gap-3 text-[13px] leading-[20px] font-medium text-[var(--admin-danger)] hover:text-red-300 hover:bg-[var(--admin-danger-surface)] transition-colors text-left w-full cursor-pointer"
            >
              <HiOutlineLogout className="text-[18px] shrink-0" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* ------------------------------------------------------------- */}
      {/* MAIN CONTENT AREA & TOP HEADER                                */}
      {/* ------------------------------------------------------------- */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header (56px) */}
        <header className="h-[56px] border-b border-[var(--admin-border)] bg-[var(--admin-shell)] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center space-x-3">
            {/* Mobile Hamburger (< 1200px) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="min-[1200px]:hidden w-10 h-10 flex items-center justify-center rounded-[8px] text-[var(--admin-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-focus)]"
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            >
              {mobileMenuOpen ? (
                <HiOutlineX className="w-5 h-5" />
              ) : (
                <HiOutlineMenuAlt2 className="w-5 h-5" />
              )}
            </button>

            {/* Mobile Logo (< 1200px) */}
            <Link to="/internal" className="min-[1200px]:hidden flex items-center space-x-2">
              <div className="w-7 h-7 rounded-[6px] bg-[var(--admin-icon-surface)] border border-[var(--admin-border)] flex items-center justify-center font-bold text-[var(--admin-accent)] text-xs">
                8B
              </div>
              <span className="font-semibold text-sm text-[var(--admin-text)]">
                8bloggen
              </span>
            </Link>

            {/* Desktop Header Title (>= 1200px) */}
            <h1 className="hidden min-[1200px]:block text-[20px] leading-[28px] admin-heading-serif font-normal text-[var(--admin-text)]">
              Admin Dashboard
            </h1>
          </div>

          {/* Right Header Status & Actions */}
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2 text-xs">
              <span className="inline-block w-2 h-2 rounded-full bg-[var(--admin-success)]"></span>
              <span className="text-[var(--admin-muted)] text-[12px] leading-[18px] font-sans">
                Operations Active
              </span>
            </div>

            <Link
              to="/workspace"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-medium bg-[var(--admin-control)] text-[var(--admin-text)] border border-[var(--admin-border)] hover:bg-[var(--admin-surface-raised)] transition-colors"
            >
              <span>Workspace</span>
              <HiOutlineExternalLink className="text-[12px]" aria-hidden="true" />
            </Link>

            <button
              onClick={handleLogout}
              className="min-[1200px]:hidden text-xs text-[var(--admin-danger)] hover:text-red-300 px-2.5 py-1.5 rounded hover:bg-[var(--admin-danger-surface)] transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          </div>

          {/* Mobile Navigation Drawer Sheet (< 1200px) */}
          {mobileMenuOpen && (
            <div className="min-[1200px]:hidden fixed inset-0 z-50 flex">
              {/* Backdrop */}
              <div
                className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity"
                onClick={() => setMobileMenuOpen(false)}
                aria-hidden="true"
              />

              {/* Drawer Sheet */}
              <div className="relative ml-0 mr-auto w-full max-w-xs bg-[var(--admin-shell)] border-r border-[var(--admin-border)] h-full flex flex-col p-5 shadow-2xl z-10 overflow-y-auto">
                <div className="flex items-center justify-between pb-4 border-b border-[var(--admin-border)]">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-8 h-8 rounded-[8px] bg-[var(--admin-icon-surface)] border border-[var(--admin-border)] flex items-center justify-center font-bold text-[var(--admin-accent)] text-xs">
                      8B
                    </div>
                    <div>
                      <span className="font-semibold text-sm text-[var(--admin-text)] block">
                        8bloggen
                      </span>
                      <span className="text-[10px] uppercase font-sans text-[var(--admin-muted)] block -mt-0.5">
                        Admin Panel
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-10 h-10 flex items-center justify-center rounded text-[var(--admin-muted)] hover:text-white hover:bg-[var(--admin-surface)] focus:outline-none"
                    aria-label="Close navigation menu"
                  >
                    <HiOutlineX className="w-5 h-5" />
                  </button>
                </div>

                {/* User identity in mobile sheet */}
                <div className="py-2.5 px-3 mt-3 rounded-[8px] bg-[var(--admin-surface)] border border-[var(--admin-border)]">
                  <div className="text-xs font-medium text-[var(--admin-text)] truncate">{user?.name || "Moderator"}</div>
                  <div className="text-[10px] font-mono text-[var(--admin-accent)] uppercase">{user?.role || "Moderator"}</div>
                </div>

                {/* Navigation Links in mobile sheet */}
                <nav className="mt-4 flex flex-col gap-1.5" aria-label="Mobile primary navigation">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        to={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        aria-current={item.isActive ? "page" : undefined}
                        className={`min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-[10px] text-sm font-medium transition-colors ${
                          item.isActive
                            ? "bg-[var(--admin-selected)] text-[var(--admin-accent)] font-semibold border border-[var(--admin-border)]"
                            : "text-[var(--admin-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-surface)]"
                        }`}
                      >
                        <Icon className="text-[18px] shrink-0" aria-hidden="true" />
                        <span>{item.name}</span>
                      </Link>
                    );
                  })}
                </nav>

                {/* Bottom utilities in mobile sheet */}
                <div className="mt-auto pt-4 border-t border-[var(--admin-border)] flex flex-col gap-2">
                  <Link
                    to="/workspace"
                    onClick={() => setMobileMenuOpen(false)}
                    className="min-h-[44px] flex items-center gap-3 px-3 py-2 rounded text-sm text-[var(--admin-muted)] hover:text-white hover:bg-[var(--admin-surface)] transition-colors"
                  >
                    <HiOutlineExternalLink className="text-[18px] shrink-0" aria-hidden="true" />
                    <span>Contributor Workspace</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleLogout();
                    }}
                    className="min-h-[44px] flex items-center gap-3 px-3 py-2 rounded text-sm text-[var(--admin-danger)] hover:text-red-300 hover:bg-[var(--admin-danger-surface)] transition-colors text-left"
                  >
                    <HiOutlineLogout className="text-[18px] shrink-0" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </header>

        {/* Main Content Body */}
        <main className="flex-1 flex flex-col">
          {children}
        </main>

        {/* Footer */}
        <footer className="border-t border-[var(--admin-border)] bg-[var(--admin-shell)] py-4 text-center text-[12px] leading-[18px] text-[var(--admin-muted)] font-sans">
          8bloggen Internal Editorial Operations &bull; Source Verification &amp; Moderation Desk
        </footer>
      </div>
    </div>
  );
}
