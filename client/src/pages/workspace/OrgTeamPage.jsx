// client/src/pages/workspace/OrgTeamPage.jsx

import React, { useState, useEffect, useContext, useCallback } from "react";
import { WorkspaceContext } from "../../context/WorkspaceContext";
import { AuthContext } from "../../context/AuthContext";
import {
  getOrganizationMembers,
  inviteOrganizationMember,
  updateOrganizationMemberRole,
  removeOrganizationMember
} from "../../features/organizations/api/organizationApi";
import {
  FaUsers,
  FaUserPlus,
  FaShieldAlt,
  FaTrashAlt,
  FaTimes,
  FaSpinner,
  FaCheckCircle,
  FaBuilding
} from "react-icons/fa";

export default function OrgTeamPage() {
  const { user } = useContext(AuthContext);
  const { activeWorkspace } = useContext(WorkspaceContext);

  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Invite Modal State
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("WRITER");
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState("");

  const orgId = activeWorkspace?.orgId;
  const isOwner = activeWorkspace?.role === "OWNER";

  const fetchMembers = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    setError("");
    try {
      const data = await getOrganizationMembers(orgId);
      setMembers(data);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load team members.");
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const handleInvite = async (e) => {
    e.preventDefault();
    setInviteError("");
    if (!inviteEmail.trim()) {
      setInviteError("Contributor email is required.");
      return;
    }

    setInviteLoading(true);
    try {
      await inviteOrganizationMember(orgId, {
        email: inviteEmail.trim(),
        role: inviteRole
      });
      setInviteModalOpen(false);
      setInviteEmail("");
      setInviteRole("WRITER");
      setSuccessMsg("Contributor successfully added to the organization.");
      fetchMembers();
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err) {
      setInviteError(err.response?.data?.error || "Failed to add member to organization.");
    } finally {
      setInviteLoading(false);
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    setError("");
    try {
      await updateOrganizationMemberRole(orgId, userId, newRole);
      setSuccessMsg("Member role updated successfully.");
      fetchMembers();
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to update role.");
    }
  };

  const handleRemove = async (userId, memberName) => {
    if (
      !window.confirm(
        `Are you sure you want to remove ${memberName || "this contributor"} from the organization?`
      )
    ) {
      return;
    }
    setError("");
    try {
      await removeOrganizationMember(orgId, userId);
      setSuccessMsg("Member removed successfully.");
      fetchMembers();
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to remove member.");
    }
  };

  if (!orgId) {
    return (
      <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
        <FaBuilding className="mx-auto text-4xl text-slate-300 mb-3" />
        <h2 className="text-base font-bold text-slate-800">No Organization Selected</h2>
        <p className="text-xs text-slate-500 mt-1">
          Switch to an organization workspace to manage its publishing team.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Team Header */}
      <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
              {activeWorkspace?.org?.name || "Organization"}
            </span>
            {activeWorkspace?.org?.verificationStatus === "VERIFIED" && (
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                Verified
              </span>
            )}
          </div>
          <h1 className="text-xl font-bold text-slate-900 mt-1">Team & Publishing Members</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage contributors authorized to draft, edit, and publish under the institutional byline.
          </p>
        </div>

        {isOwner && (
          <button
            type="button"
            onClick={() => setInviteModalOpen(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-2xs transition flex items-center gap-2 shrink-0 self-start sm:self-auto"
          >
            <FaUserPlus className="text-xs" />
            <span>Add Contributor</span>
          </button>
        )}
      </div>

      {/* Notifications */}
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 font-medium flex items-center gap-2">
          <FaCheckCircle className="text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Members Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <FaSpinner className="animate-spin text-2xl mx-auto mb-2 text-blue-600" />
            <p className="text-xs">Loading team roster...</p>
          </div>
        ) : members.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <FaUsers className="mx-auto text-3xl text-slate-300 mb-2" />
            <p className="text-sm font-semibold">No active team members found.</p>
          </div>
        ) : (
          <div>
            {/* Mobile Cards View (< sm) */}
            <div className="block sm:hidden divide-y divide-slate-100">
              {members.map((m) => {
                const isCurrent = (user?.id || user?._id) === m.userId;
                return (
                  <div key={m._id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-700 font-bold flex items-center justify-center text-xs shrink-0">
                          {m.name?.charAt(0).toUpperCase() || "C"}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                            <span>{m.name}</span>
                            {isCurrent && (
                              <span className="text-[10px] text-slate-400 font-normal">(You)</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 break-all">{m.email}</div>
                        </div>
                      </div>

                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => handleRemove(m.userId, m.name)}
                          className="p-2 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 transition"
                          title={isCurrent ? "Leave Organization" : "Remove Contributor"}
                        >
                          <FaTrashAlt />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-50 text-xs">
                      <div>
                        {isOwner && !isCurrent ? (
                          <select
                            value={m.role}
                            onChange={(e) => handleRoleChange(m.userId, e.target.value)}
                            className="px-2.5 py-1 text-xs font-semibold bg-white border border-slate-300 rounded-md focus:ring-1 focus:ring-blue-500"
                          >
                            <option value="WRITER">WRITER</option>
                            <option value="EDITOR">EDITOR</option>
                            <option value="OWNER">OWNER</option>
                          </select>
                        ) : (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${
                              m.role === "OWNER"
                                ? "bg-purple-50 text-purple-700 border border-purple-200"
                                : m.role === "EDITOR"
                                ? "bg-blue-50 text-blue-700 border border-blue-200"
                                : "bg-slate-100 text-slate-700 border border-slate-200"
                            }`}
                          >
                            {m.role}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                          <span>Active</span>
                        </span>
                        <span>{m.joinedAt ? new Date(m.joinedAt).toLocaleDateString() : ""}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View (>= sm) */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider font-semibold">
                  <tr>
                    <th scope="col" className="px-5 py-3.5">
                      Contributor
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Role
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Status
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Joined Date
                    </th>
                    {isOwner && (
                      <th scope="col" className="px-5 py-3.5 text-right">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {members.map((m) => {
                    const isCurrent = (user?.id || user?._id) === m.userId;
                    return (
                      <tr key={m._id} className="hover:bg-slate-50/60 transition">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 font-bold flex items-center justify-center text-xs shrink-0">
                              {m.name?.charAt(0).toUpperCase() || "C"}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                <span>{m.name}</span>
                                {isCurrent && (
                                  <span className="text-[10px] text-slate-400 font-normal">(You)</span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500">{m.email}</div>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          {isOwner && !isCurrent ? (
                            <select
                              value={m.role}
                              onChange={(e) => handleRoleChange(m.userId, e.target.value)}
                              className="px-2.5 py-1 text-xs font-semibold bg-white border border-slate-300 rounded-md focus:ring-1 focus:ring-blue-500"
                            >
                              <option value="WRITER">WRITER</option>
                              <option value="EDITOR">EDITOR</option>
                              <option value="OWNER">OWNER</option>
                            </select>
                          ) : (
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-bold ${
                                m.role === "OWNER"
                                  ? "bg-purple-50 text-purple-700 border border-purple-200"
                                  : m.role === "EDITOR"
                                  ? "bg-blue-50 text-blue-700 border border-blue-200"
                                  : "bg-slate-100 text-slate-700 border border-slate-200"
                              }`}
                            >
                              {m.role}
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                            <span>Active</span>
                          </span>
                        </td>

                        <td className="px-5 py-4 text-slate-500 font-mono text-[11px]">
                          {m.joinedAt ? new Date(m.joinedAt).toLocaleDateString() : "—"}
                        </td>

                        {isOwner && (
                          <td className="px-5 py-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemove(m.userId, m.name)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 transition"
                              title={isCurrent ? "Leave Organization" : "Remove Contributor"}
                            >
                              <FaTrashAlt />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Add Contributor Modal */}
      {inviteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-member-title"
        >
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h2 id="add-member-title" className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FaUserPlus className="text-blue-600" />
                <span>Add Contributor to Team</span>
              </h2>
              <button
                type="button"
                onClick={() => setInviteModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleInvite} className="p-6 space-y-4">
              {inviteError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  {inviteError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contributor Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="writer@example.com"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Contributor must have a registered account on 8bloggen.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Team Role
                </label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="WRITER">WRITER (Can draft and submit articles for this org)</option>
                  <option value="EDITOR">EDITOR (Can view and edit all organization drafts)</option>
                  <option value="OWNER">OWNER (Full team and profile administration)</option>
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setInviteModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={inviteLoading}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-2xs flex items-center gap-1.5 disabled:opacity-50"
                >
                  {inviteLoading && <FaSpinner className="animate-spin text-xs" />}
                  <span>{inviteLoading ? "Adding..." : "Add to Team"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
