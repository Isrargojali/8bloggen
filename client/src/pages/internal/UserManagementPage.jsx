// client/src/pages/internal/UserManagementPage.jsx

import React, { useState, useEffect, useContext, useCallback } from "react";
import axios from "../../api/axios";
import { AuthContext } from "../../context/AuthContext";
import InternalModeratorLayout from "../../components/layout/InternalModeratorLayout";
import SEO from "../../components/common/SEO";
import Modal from "../../components/common/Modal";
import Pagination from "../../components/common/Pagination";
import {
  FaSearch,
  FaUserShield,
  FaBan,
  FaCheck,
  FaExclamationTriangle,
  FaSpinner,
} from "react-icons/fa";

export default function UserManagementPage() {
  const { user: currentUser } = useContext(AuthContext);

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Filters & Pagination
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);

  // Modal / Confirm state
  const [selectedUser, setSelectedUser] = useState(null);
  const [pendingRole, setPendingRole] = useState("");
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        page,
        limit: 15,
      };
      if (search.trim()) params.search = search.trim();
      if (roleFilter !== "all") params.role = roleFilter;
      if (statusFilter !== "all") params.isBlocked = statusFilter === "blocked";

      const res = await axios.get("/admin/users", { params });
      if (res.data && res.data.users) {
        setUsers(res.data.users);
        setTotalPages(res.data.pagination?.totalPages || 1);
        setTotalUsers(res.data.pagination?.total || res.data.users.length);
      }
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load users list.");
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, statusFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleRoleChangeConfirm = async () => {
    if (!selectedUser || !pendingRole) return;
    setActionLoading(true);
    setError("");
    setNotice("");

    try {
      const res = await axios.patch(`/admin/users/${selectedUser._id || selectedUser.id}/role`, {
        role: pendingRole,
      });

      setNotice(
        `Role updated for ${selectedUser.name || selectedUser.email} to ${pendingRole}.`
      );
      setRoleModalOpen(false);
      setSelectedUser(null);
      fetchUsers();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to update user role.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleBlock = async (targetUser) => {
    const isBlocking = !targetUser.isBlocked;
    const confirmMsg = isBlocking
      ? `Are you sure you want to block ${targetUser.name || targetUser.email}? They will no longer be able to log in or publish.`
      : `Unblock ${targetUser.name || targetUser.email}?`;

    if (!window.confirm(confirmMsg)) return;

    setActionLoading(true);
    setError("");
    setNotice("");

    try {
      await axios.patch(`/admin/users/${targetUser._id || targetUser.id}/block`, {
        isBlocked: isBlocking,
      });

      setNotice(
        `${targetUser.name || targetUser.email} has been ${
          isBlocking ? "blocked" : "unblocked"
        }.`
      );
      fetchUsers();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to update user status.");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <InternalModeratorLayout>
      <SEO
        title="User Management & Roles — 8bloggen Internal"
        description="Admin User Management and Platform Role Assignment Desk"
        noindex={true}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-[#2A3644] mb-6 gap-4">
          <div>
            <div className="flex items-center space-x-2 text-xs font-mono text-[#A7B1BE] mb-1">
              <span>Internal Administration</span>
              <span>/</span>
              <span className="text-[#6FD3D8]">Access Control</span>
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              User Management & Platform Roles
            </h1>
            <p className="mt-1 text-xs text-[#A7B1BE]">
              Assign contributor and administrative privileges. Changes are audited and enforced immediately.
            </p>
          </div>
          <div className="flex items-center space-x-3 text-xs font-mono text-[#A7B1BE]">
            <span className="px-3 py-1.5 rounded bg-[#111821] border border-[#2A3644]">
              Total Accounts: <strong className="text-white">{totalUsers}</strong>
            </span>
          </div>
        </div>

        {/* Notices & Alerts */}
        {error && (
          <div className="mb-6 p-4 rounded bg-rose-950/60 border border-rose-800 text-rose-300 text-xs flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <FaExclamationTriangle className="shrink-0 text-sm" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => setError("")}
              className="text-rose-400 hover:text-white"
            >
              &times;
            </button>
          </div>
        )}

        {notice && (
          <div className="mb-6 p-4 rounded bg-emerald-950/60 border border-emerald-800 text-emerald-300 text-xs flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <FaCheck className="shrink-0 text-sm" />
              <span>{notice}</span>
            </div>
            <button
              onClick={() => setNotice("")}
              className="text-emerald-400 hover:text-white"
            >
              &times;
            </button>
          </div>
        )}

        {/* Search & Filter Toolbar */}
        <div className="p-4 rounded-lg bg-[#111821] border border-[#2A3644] mb-6 flex flex-col md:flex-row items-center gap-4">
          <div className="relative flex-1 w-full">
            <FaSearch className="absolute left-3.5 top-3 text-[#A7B1BE] text-xs pointer-events-none" />
            <input
              type="text"
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 text-xs bg-[#17212C] border border-[#2A3644] rounded text-white placeholder-[#A7B1BE] focus:outline-none focus:border-[#6FD3D8]"
            />
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 text-xs bg-[#17212C] border border-[#2A3644] rounded text-white focus:outline-none focus:border-[#6FD3D8]"
            >
              <option value="all">All Roles</option>
              <option value="writer">Writers</option>
              <option value="moderator">Moderators</option>
              <option value="admin">Administrators</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 text-xs bg-[#17212C] border border-[#2A3644] rounded text-white focus:outline-none focus:border-[#6FD3D8]"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="blocked">Blocked Only</option>
            </select>
          </div>
        </div>

        {/* Users Table */}
        <div className="rounded-lg bg-[#111821] border border-[#2A3644] overflow-hidden">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center text-[#A7B1BE] space-y-3">
              <FaSpinner className="animate-spin text-2xl text-[#6FD3D8]" />
              <span className="text-xs font-mono">Loading user catalog...</span>
            </div>
          ) : users.length === 0 ? (
            <div className="py-20 text-center text-xs text-[#A7B1BE] font-mono">
              No matching user records found.
            </div>
          ) : (
            <>
              {/* Mobile Cards (visible < md) */}
              <div className="block md:hidden divide-y divide-[#2A3644]">
                {users.map((u) => {
                  const isSelf =
                    (currentUser?._id && currentUser._id === u._id) ||
                    (currentUser?.id && currentUser.id === u.id);

                  const roleBadgeColor =
                    u.role === "admin"
                      ? "bg-amber-950/80 text-amber-300 border-amber-800"
                      : u.role === "moderator"
                      ? "bg-teal-950/80 text-teal-300 border-teal-800"
                      : "bg-slate-800 text-slate-300 border-slate-700";

                  return (
                    <div key={u._id || u.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-white text-sm">
                            {u.name || "Unnamed Contributor"}
                            {isSelf && (
                              <span className="ml-2 text-[10px] font-mono text-[#6FD3D8] bg-[#17212C] px-1.5 py-0.5 rounded border border-[#2A3644]">
                                You
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#A7B1BE] font-mono break-all">{u.email}</div>
                        </div>

                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono uppercase border shrink-0 ${roleBadgeColor}`}
                        >
                          {u.role || (u.isAdmin ? "admin" : "writer")}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono text-[11px] text-[#A7B1BE] bg-[#17212C] px-2 py-0.5 rounded border border-[#2A3644] capitalize">
                          Trust: {u.trustTier || "untrusted"}
                        </span>
                        {u.isBlocked ? (
                          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-rose-950 text-rose-300 border border-rose-800">
                            Blocked
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-emerald-950 text-emerald-300 border border-emerald-800">
                            Active
                          </span>
                        )}
                        <span className="text-[#A7B1BE] font-mono text-[11px]">
                          Joined {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}
                        </span>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={isSelf || actionLoading}
                          onClick={() => {
                            setSelectedUser(u);
                            setPendingRole(u.role || (u.isAdmin ? "admin" : "writer"));
                            setRoleModalOpen(true);
                          }}
                          className={`flex-1 min-h-[44px] flex items-center justify-center px-3 py-2 rounded text-xs font-medium border transition-colors ${
                            isSelf
                              ? "opacity-40 cursor-not-allowed bg-transparent text-[#A7B1BE] border-[#2A3644]"
                              : "bg-[#17212C] text-[#6FD3D8] border-[#2A3644] hover:bg-[#202E3D]"
                          }`}
                        >
                          <FaUserShield className="inline mr-1.5 text-xs" />
                          Change Role
                        </button>

                        <button
                          type="button"
                          disabled={isSelf || actionLoading}
                          onClick={() => handleToggleBlock(u)}
                          className={`flex-1 min-h-[44px] flex items-center justify-center px-3 py-2 rounded text-xs font-medium border transition-colors ${
                            isSelf
                              ? "opacity-40 cursor-not-allowed bg-transparent text-[#A7B1BE] border-[#2A3644]"
                              : u.isBlocked
                              ? "bg-emerald-950/80 text-emerald-300 border-emerald-800 hover:bg-emerald-900"
                              : "bg-rose-950/80 text-rose-300 border-rose-800 hover:bg-rose-900"
                          }`}
                        >
                          {u.isBlocked ? (
                            <>
                              <FaCheck className="inline mr-1.5 text-xs" /> Unblock
                            </>
                          ) : (
                            <>
                              <FaBan className="inline mr-1.5 text-xs" /> Block
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (hidden < md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#2A3644] bg-[#17212C]/60 text-[11px] font-mono uppercase text-[#A7B1BE]">
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Trust Tier</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Registered</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2A3644]">
                    {users.map((u) => {
                      const isSelf =
                        (currentUser?._id && currentUser._id === u._id) ||
                        (currentUser?.id && currentUser.id === u.id);

                      const roleBadgeColor =
                        u.role === "admin"
                          ? "bg-amber-950/80 text-amber-300 border-amber-800"
                          : u.role === "moderator"
                          ? "bg-teal-950/80 text-teal-300 border-teal-800"
                          : "bg-slate-800 text-slate-300 border-slate-700";

                      return (
                        <tr key={u._id || u.id} className="hover:bg-[#17212C]/40 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-white">
                              {u.name || "Unnamed Contributor"}
                              {isSelf && (
                                <span className="ml-2 text-[10px] font-mono text-[#6FD3D8] bg-[#17212C] px-1.5 py-0.5 rounded border border-[#2A3644]">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#A7B1BE] font-mono">{u.email}</div>
                          </td>

                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono uppercase border ${roleBadgeColor}`}
                            >
                              {u.role || (u.isAdmin ? "admin" : "writer")}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 font-mono text-[11px] text-[#A7B1BE] capitalize">
                            {u.trustTier || "untrusted"}
                          </td>

                          <td className="py-3.5 px-4">
                            {u.isBlocked ? (
                              <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-rose-950 text-rose-300 border border-rose-800">
                                Blocked
                              </span>
                            ) : (
                              <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-emerald-950 text-emerald-300 border border-emerald-800">
                                Active
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-[#A7B1BE] font-mono text-[11px]">
                            {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end space-x-2">
                              {/* Role change button */}
                              <button
                                type="button"
                                disabled={isSelf || actionLoading}
                                onClick={() => {
                                  setSelectedUser(u);
                                  setPendingRole(u.role || (u.isAdmin ? "admin" : "writer"));
                                  setRoleModalOpen(true);
                                }}
                                className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
                                  isSelf
                                    ? "opacity-40 cursor-not-allowed bg-transparent text-[#A7B1BE] border-[#2A3644]"
                                    : "bg-[#17212C] text-[#6FD3D8] border-[#2A3644] hover:bg-[#202E3D] hover:border-[#6FD3D8]/50"
                                }`}
                                title={isSelf ? "Cannot change your own role" : "Modify User Role"}
                              >
                                <FaUserShield className="inline mr-1 text-[10px]" />
                                Role
                              </button>

                              {/* Block/Unblock toggle */}
                              <button
                                type="button"
                                disabled={isSelf || actionLoading}
                                onClick={() => handleToggleBlock(u)}
                                className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
                                  isSelf
                                  ? "opacity-40 cursor-not-allowed bg-transparent text-[#A7B1BE] border-[#2A3644]"
                                  : u.isBlocked
                                  ? "bg-emerald-950/80 text-emerald-300 border-emerald-800 hover:bg-emerald-900"
                                  : "bg-rose-950/80 text-rose-300 border-rose-800 hover:bg-rose-900"
                                }`}
                                title={isSelf ? "Cannot block your own account" : u.isBlocked ? "Unblock account" : "Block account"}
                              >
                                {u.isBlocked ? (
                                  <>
                                    <FaCheck className="inline mr-1 text-[10px]" /> Unblock
                                  </>
                                ) : (
                                  <>
                                    <FaBan className="inline mr-1 text-[10px]" /> Block
                                  </>
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Pagination Footer */}
          <Pagination
            page={page}
            totalPages={totalPages}
            total={totalUsers}
            itemLabel="users"
            onPageChange={setPage}
          />
        </div>
      </div>

      {/* Role Assignment Modal */}
      {selectedUser && (
        <Modal
          isOpen={roleModalOpen}
          onClose={() => setRoleModalOpen(false)}
          title="Assign Platform Role"
          description={`Select platform role for ${selectedUser.name || selectedUser.email}.`}
          size="sm"
          footer={
            <>
              <button
                type="button"
                onClick={() => setRoleModalOpen(false)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleRoleChangeConfirm}
                className="px-4 py-1.5 text-xs font-semibold rounded bg-[#6FD3D8] hover:bg-[#5ec0c5] text-[#0B0F14] transition-colors disabled:opacity-50"
              >
                {actionLoading ? "Applying..." : "Confirm Role Update"}
              </button>
            </>
          }
        >
          <div className="space-y-3">
            {[
              {
                id: "writer",
                name: "Writer (Contributor)",
                desc: "Standard access: can create articles, draft content, and view personal workspace.",
              },
              {
                id: "moderator",
                name: "Moderator (Editorial Desk)",
                desc: "Access to internal review queue: can verify sources and approve/reject articles.",
              },
              {
                id: "admin",
                name: "Administrator (Executive Desk)",
                desc: "Full platform permissions: organizations, user roles, quotas, advertising, and moderation.",
              },
            ].map((r) => (
              <label
                key={r.id}
                className={`block p-3 rounded border cursor-pointer transition-colors ${
                  pendingRole === r.id
                    ? "bg-slate-50 border-[#6FD3D8]"
                    : "bg-white border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <input
                    type="radio"
                    name="roleOption"
                    value={r.id}
                    checked={pendingRole === r.id}
                    onChange={(e) => setPendingRole(e.target.value)}
                    className="text-[#6FD3D8] focus:ring-0"
                  />
                  <span className="text-xs font-semibold text-slate-900">{r.name}</span>
                </div>
                <p className="mt-1 pl-6 text-[11px] text-slate-500 leading-relaxed">
                  {r.desc}
                </p>
              </label>
            ))}
          </div>
        </Modal>
      )}
    </InternalModeratorLayout>
  );
}
