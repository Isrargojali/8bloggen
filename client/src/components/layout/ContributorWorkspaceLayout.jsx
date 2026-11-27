// client/src/components/layout/ContributorWorkspaceLayout.jsx

import React, { useState, useContext, useRef, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import { WorkspaceContext } from "../../context/WorkspaceContext";
import Logo from "../../assets/logo.png";
import CreateOrganizationModal from "../../features/organizations/components/CreateOrganizationModal";
import {
  FaThLarge,
  FaFileAlt,
  FaPlusCircle,
  FaSignOutAlt,
  FaBars,
  FaTimes,
  FaExternalLinkAlt,
  FaBuilding,
  FaChevronDown,
  FaUsers,
  FaCog,
  FaCheck,
  FaUser,
  FaImage,
  FaLayerGroup
} from "react-icons/fa";

export default function ContributorWorkspaceLayout({ children }) {
  const { user, logout } = useContext(AuthContext);
  const { organizations, activeWorkspace, switchWorkspace, refreshOrganizations } =
    useContext(WorkspaceContext);
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const switcherRef = useRef(null);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (switcherRef.current && !switcherRef.current.contains(event.target)) {
        setSwitcherOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Mobile menu scroll lock
  useEffect(() => {
    if (mobileMenuOpen) {
      const original = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = original;
      };
    }
  }, [mobileMenuOpen]);

  const isOrg = activeWorkspace?.type === "organization" && activeWorkspace.orgId;
  const orgParam = isOrg ? `?org=${activeWorkspace.orgId}` : "";

  // Dynamic Navigation Links based on active workspace
  const navLinks = [
    {
      name: "Overview",
      path: `/workspace${orgParam}`,
      basePath: "/workspace",
      icon: <FaThLarge className="text-sm" />,
      exact: true
    },
    {
      name: isOrg ? "Org Articles" : "My Articles",
      path: `/workspace/articles${orgParam}`,
      basePath: "/workspace/articles",
      icon: <FaFileAlt className="text-sm" />,
      exact: false
    },
    {
      name: "New Article",
      path: `/workspace/articles/new${orgParam}`,
      basePath: "/workspace/articles/new",
      icon: <FaPlusCircle className="text-sm" />,
      exact: true
    },
    {
      name: "Media",
      path: `/workspace/media${orgParam}`,
      basePath: "/workspace/media",
      icon: <FaImage className="text-sm" />,
      exact: true
    },
    {
      name: "Plan & Usage",
      path: `/workspace/plan${orgParam}`,
      basePath: "/workspace/plan",
      icon: <FaLayerGroup className="text-sm" />,
      exact: true
    }
  ];

  // If in an organization workspace, add Team and Profile links
  if (isOrg) {
    navLinks.push({
      name: "Team",
      path: `/workspace/team${orgParam}`,
      basePath: "/workspace/team",
      icon: <FaUsers className="text-sm" />,
      exact: true
    });

    if (activeWorkspace.role === "OWNER") {
      navLinks.push({
        name: "Profile",
        path: `/workspace/profile${orgParam}`,
        basePath: "/workspace/profile",
        icon: <FaCog className="text-sm" />,
        exact: true
      });
    }
  }

  const isLinkActive = (item) => {
    if (item.exact) {
      return location.pathname === item.basePath;
    }
    return location.pathname.startsWith(item.basePath);
  };

  const userInitial = user?.name ? user.name.charAt(0).toUpperCase() : "C";

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#152033] flex flex-col font-ui antialiased">
      {/* Top Workspace Bar */}
      <header className="sticky top-0 z-40 bg-white border-b border-[#D8E0EA] shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Left: Branding & Workspace Switcher */}
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2">
              <img src={Logo} alt="8bloggen" className="h-8 w-auto" />
            </Link>
            <span className="hidden sm:inline-block w-px h-5 bg-slate-300" aria-hidden="true" />

            {/* Interactive Workspace Switcher Dropdown */}
            <div className="relative" ref={switcherRef}>
              <button
                type="button"
                onClick={() => setSwitcherOpen(!switcherOpen)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 transition"
                aria-expanded={switcherOpen}
                aria-haspopup="true"
              >
                {isOrg ? (
                  <>
                    <FaBuilding className="text-blue-600 text-xs shrink-0" />
                    <span className="max-w-[100px] xs:max-w-[140px] sm:max-w-[200px] truncate">
                      {activeWorkspace.org?.name || "Organization"}
                    </span>
                    <span className="text-[10px] uppercase font-mono px-1.5 py-0.2 bg-blue-100 text-blue-800 rounded shrink-0">
                      {activeWorkspace.role}
                    </span>
                  </>
                ) : (
                  <>
                    <FaUser className="text-slate-500 text-xs shrink-0" />
                    <span className="truncate max-w-[90px] xs:max-w-[130px] sm:max-w-none">
                      Personal: {user?.name?.split(" ")[0] || "Me"}
                    </span>
                  </>
                )}
                <FaChevronDown className="text-[10px] text-slate-400 ml-0.5 shrink-0" />
              </button>

              {switcherOpen && (
                <div className="absolute left-0 mt-2 w-[calc(100vw-2rem)] sm:w-72 max-w-sm bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-50 animate-fadeIn">
                  <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Switch Workspace
                  </div>

                  {/* Personal Workspace Option */}
                  <button
                    type="button"
                    onClick={() => {
                      switchWorkspace("personal");
                      setSwitcherOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 flex items-center justify-between text-xs hover:bg-slate-50 transition ${
                      !isOrg ? "font-bold text-blue-700 bg-blue-50/50" : "text-slate-700"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-700">
                        {userInitial}
                      </div>
                      <div>
                        <div>Personal Workspace</div>
                        <div className="text-[10px] font-normal text-slate-400">
                          {user?.name}
                        </div>
                      </div>
                    </div>
                    {!isOrg && <FaCheck className="text-blue-600 text-xs" />}
                  </button>

                  {/* Organizations Section */}
                  {organizations.length > 0 && (
                    <>
                      <div className="border-t border-slate-100 my-1.5" />
                      <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Organizations
                      </div>
                      {organizations.map((org) => {
                        const active = isOrg && activeWorkspace.orgId === org._id;
                        return (
                          <button
                            key={org._id}
                            type="button"
                            onClick={() => {
                              switchWorkspace("organization", org._id);
                              setSwitcherOpen(false);
                            }}
                            className={`w-full text-left px-3 py-2 flex items-center justify-between text-xs hover:bg-slate-50 transition ${
                              active ? "font-bold text-blue-700 bg-blue-50/50" : "text-slate-700"
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-6 h-6 rounded bg-blue-50 border border-blue-200 flex items-center justify-center text-[11px] text-blue-600 shrink-0">
                                <FaBuilding />
                              </div>
                              <div className="min-w-0">
                                <div className="truncate">{org.name}</div>
                                <div className="text-[10px] font-normal text-slate-400 flex items-center gap-1.5">
                                  <span>Role: {org.role}</span>
                                  {org.verificationStatus === "VERIFIED" && (
                                    <span className="text-emerald-600 font-semibold">• Verified</span>
                                  )}
                                </div>
                              </div>
                            </div>
                            {active && <FaCheck className="text-blue-600 text-xs shrink-0" />}
                          </button>
                        );
                      })}
                    </>
                  )}

                  <div className="border-t border-slate-100 my-1.5" />

                  {/* Create Org Action */}
                  <button
                    type="button"
                    onClick={() => {
                      setSwitcherOpen(false);
                      setCreateModalOpen(true);
                    }}
                    className="w-full text-left px-3 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 flex items-center gap-2 transition"
                  >
                    <FaPlusCircle className="text-xs" />
                    <span>Establish Organization...</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center space-x-1" aria-label="Workspace Navigation">
            {navLinks.map((item) => {
              const active = isLinkActive(item);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition ${
                    active
                      ? "bg-blue-50 text-blue-700 border border-blue-200 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                  aria-current={active ? "page" : undefined}
                >
                  {item.icon}
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right: Contributor identity and quick actions */}
          <div className="hidden md:flex items-center gap-4">
            <Link
              to="/"
              className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium"
              title="Open public reference encyclopedia"
            >
              <span>Public Reference</span>
              <FaExternalLinkAlt className="text-[10px]" />
            </Link>

            <span className="w-px h-5 bg-slate-200" aria-hidden="true" />

            {/* Contributor Profile Pill */}
            <div className="flex items-center gap-2.5">
              <div
                className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-xs shadow-2xs"
                aria-hidden="true"
              >
                {userInitial}
              </div>
              <div className="text-left">
                <div className="text-xs font-bold text-slate-900 leading-tight">
                  {user?.name || "Contributor"}
                </div>
                <div className="text-[10px] text-slate-500 flex items-center gap-1">
                  <span>{isOrg ? activeWorkspace.org?.name : "Standard Contributor"}</span>
                </div>
              </div>
            </div>

            {/* Sign Out Button */}
            <button
              type="button"
              onClick={handleLogout}
              className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
              aria-label="Sign out of workspace"
              title="Sign Out"
            >
              <FaSignOutAlt className="text-sm" />
            </button>
          </div>

          {/* Mobile hamburger */}
          <div className="flex items-center md:hidden gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="w-11 h-11 flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus:outline-none"
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle workspace navigation menu"
            >
              {mobileMenuOpen ? <FaTimes className="w-5 h-5" /> : <FaBars className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-4 space-y-3 max-h-[calc(100vh-64px)] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-xs">
                  {userInitial}
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">{user?.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {isOrg ? activeWorkspace.org?.name : "Personal Workspace"}
                  </div>
                </div>
              </div>

              {/* Mobile Switch to Personal if currently Org */}
              {isOrg && (
                <button
                  type="button"
                  onClick={() => switchWorkspace("personal")}
                  className="text-xs text-blue-600 font-semibold hover:underline"
                >
                  Personal
                </button>
              )}
            </div>

            <nav className="space-y-1" aria-label="Mobile Workspace Navigation">
              {navLinks.map((item) => {
                const active = isLinkActive(item);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-semibold ${
                      active
                        ? "bg-blue-50 text-blue-700 font-bold"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {item.icon}
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setCreateModalOpen(true);
                }}
                className="text-xs text-blue-600 font-semibold hover:underline"
              >
                + Establish Org
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="text-xs text-red-600 hover:underline flex items-center gap-1 font-semibold"
              >
                <FaSignOutAlt /> Sign Out
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Workspace Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {children}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-[#D8E0EA] py-4 text-center text-xs text-slate-500">
        <p>
          8bloggen Contributor Workspace • Regional Reference Knowledge Platform for Gilgit-Baltistan
        </p>
      </footer>

      {/* Create Organization Modal */}
      <CreateOrganizationModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreated={(org) => {
          refreshOrganizations();
          switchWorkspace("organization", org._id);
        }}
      />
    </div>
  );
}
