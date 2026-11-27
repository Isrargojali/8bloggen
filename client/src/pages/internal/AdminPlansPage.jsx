// client/src/pages/internal/AdminPlansPage.jsx

import React, { useState, useEffect } from "react";
import {
  getAdminPlans,
  createAdminPlan,
  updateAdminPlan,
  deactivateAdminPlan,
  activateAdminPlan,
  assignAdminPlan,
  getAdminSubscriptionEvents
} from "../../features/plans/api/plansApi";
import Modal from "../../components/common/Modal";
import {
  FaLayerGroup,
  FaPlus,
  FaEdit,
  FaBan,
  FaCheckCircle,
  FaUserCheck,
  FaHistory,
  FaExclamationTriangle,
  FaSyncAlt,
  FaShieldAlt,
  FaBuilding,
  FaUser
} from "react-icons/fa";

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

export default function AdminPlansPage() {
  const [plans, setPlans] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("plans"); // "plans" | "assign" | "events"

  // Modal States
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [assignModalOpen, setAssignModalOpen] = useState(false);

  // Form State for Create/Edit Plan
  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    type: "PERSONAL",
    price: 0,
    currency: "PKR",
    billingPeriod: "MONTHLY",
    publishedArticles: 1,
    imagesPerArticle: 3,
    storageMB: 100,
    organizationSeats: "",
    features: "BASIC_PUBLISHING",
    displayOrder: 1
  });

  // Form State for Manual Plan Assignment
  const [assignForm, setAssignForm] = useState({
    entityType: "USER",
    entityId: "",
    planId: "",
    reason: ""
  });
  const [assignStatus, setAssignStatus] = useState({ loading: false, success: null, error: null });

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [plansData, eventsData] = await Promise.all([
        getAdminPlans(),
        getAdminSubscriptionEvents({ limit: 30 }).catch(() => ({ events: [] }))
      ]);
      setPlans(plansData.plans || []);
      setEvents(eventsData.events || []);
    } catch (err) {
      console.error("Admin plans fetch error:", err);
      setError(err.response?.data?.error || "Failed to load admin plans.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openCreateModal = () => {
    setEditingPlan(null);
    setFormData({
      name: "",
      slug: "",
      type: "PERSONAL",
      price: 0,
      currency: "PKR",
      billingPeriod: "MONTHLY",
      publishedArticles: 1,
      imagesPerArticle: 3,
      storageMB: 100,
      organizationSeats: "",
      features: "BASIC_PUBLISHING",
      displayOrder: plans.length + 1
    });
    setPlanModalOpen(true);
  };

  const openEditModal = (p) => {
    setEditingPlan(p);
    setFormData({
      name: p.name,
      slug: p.slug,
      type: p.type,
      price: p.price,
      currency: p.currency || "PKR",
      billingPeriod: p.billingPeriod || "MONTHLY",
      publishedArticles: p.limits?.publishedArticles || 1,
      imagesPerArticle: p.limits?.imagesPerArticle || 3,
      storageMB: Math.round((p.limits?.totalStorageBytes || 104857600) / (1024 * 1024)),
      organizationSeats: p.limits?.organizationSeats || "",
      features: (p.features || []).join(", "),
      displayOrder: p.displayOrder || 1
    });
    setPlanModalOpen(true);
  };

  const handleSavePlan = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: formData.name.trim(),
        slug: formData.slug.trim(),
        type: formData.type,
        price: Number(formData.price),
        currency: formData.currency.trim(),
        billingPeriod: formData.billingPeriod,
        limits: {
          publishedArticles: Number(formData.publishedArticles),
          imagesPerArticle: Number(formData.imagesPerArticle),
          totalStorageBytes: Number(formData.storageMB) * 1024 * 1024,
          organizationSeats: formData.organizationSeats ? Number(formData.organizationSeats) : null
        },
        features: formData.features
          ? formData.features.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean)
          : [],
        displayOrder: Number(formData.displayOrder)
      };

      if (editingPlan) {
        await updateAdminPlan(editingPlan._id, payload);
      } else {
        await createAdminPlan(payload);
      }
      setPlanModalOpen(false);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.error || "Failed to save plan.");
    }
  };

  const handleToggleActive = async (p) => {
    const action = p.isActive ? "deactivate" : "activate";
    if (
      !window.confirm(
        `Are you sure you want to ${action} plan "${p.name}"? Existing subscribers will retain their plan.`
      )
    ) {
      return;
    }

    try {
      if (p.isActive) {
        await deactivateAdminPlan(p._id);
      } else {
        await activateAdminPlan(p._id);
      }
      fetchData();
    } catch (err) {
      alert(err.response?.data?.error || `Failed to ${action} plan.`);
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    setAssignStatus({ loading: true, success: null, error: null });
    try {
      const res = await assignAdminPlan({
        entityType: assignForm.entityType,
        entityId: assignForm.entityId.trim(),
        planId: assignForm.planId,
        reason: assignForm.reason.trim() || "Admin manual plan assignment"
      });
      setAssignStatus({
        loading: false,
        success: `Successfully assigned plan to ${assignForm.entityType} ${assignForm.entityId}.`,
        error: null
      });
      setAssignForm({ entityType: "USER", entityId: "", planId: "", reason: "" });
      fetchData();
    } catch (err) {
      setAssignStatus({
        loading: false,
        success: null,
        error: err.response?.data?.error || "Failed to assign plan."
      });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 font-ui">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Subscription & Plan Management
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
              Admin Desk
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Configure platform plans, resource limits, manual entity assignments, and inspect the immutable audit log.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={fetchData}
            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
            title="Refresh"
          >
            <FaSyncAlt className={`text-sm ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-2xs transition"
          >
            <FaPlus className="text-xs" />
            Create Plan
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-3">
          <FaExclamationTriangle className="text-rose-500 mt-0.5 shrink-0" />
          <div>{error}</div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-4 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("plans")}
          className={`pb-3 text-sm font-bold border-b-2 transition ${
            activeTab === "plans"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Configured Plans ({plans.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("assign")}
          className={`pb-3 text-sm font-bold border-b-2 transition ${
            activeTab === "assign"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Manual Plan Assignment
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("events")}
          className={`pb-3 text-sm font-bold border-b-2 transition ${
            activeTab === "events"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Audit History ({events.length})
        </button>
      </div>

      {/* TAB 1: CONFIGURED PLANS */}
      {activeTab === "plans" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {plans.map((p) => (
              <div
                key={p._id}
                className={`bg-white rounded-xl border ${
                  p.isActive ? "border-slate-200" : "border-slate-200 bg-slate-50/70 opacity-80"
                } shadow-2xs p-6 flex flex-col justify-between`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                        p.type === "ORGANIZATION"
                          ? "bg-purple-100 text-purple-800"
                          : "bg-sky-100 text-sky-800"
                      }`}
                    >
                      {p.type}
                    </span>
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                        p.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {p.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900">{p.name}</h3>
                  <div className="text-xs text-slate-400 font-mono mt-0.5">{p.slug}</div>

                  <div className="mt-4 pt-3 border-t border-slate-100 text-sm font-bold text-slate-800">
                    {p.price === 0 ? "Free / Pilot" : `${p.currency || "PKR"} ${p.price}`}
                    <span className="text-xs text-slate-500 font-normal">
                      {" "}
                      / {p.billingPeriod?.toLowerCase()}
                    </span>
                  </div>

                  {/* Limits summary */}
                  <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Published Articles:</span>
                      <span className="font-semibold text-slate-800">
                        {p.limits?.publishedArticles || 1}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Images Per Article:</span>
                      <span className="font-semibold text-slate-800">
                        {p.limits?.imagesPerArticle || 3}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Cloud Storage:</span>
                      <span className="font-semibold text-slate-800">
                        {formatBytes(p.limits?.totalStorageBytes)}
                      </span>
                    </div>
                    {p.type === "ORGANIZATION" && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Team Seats:</span>
                        <span className="font-semibold text-slate-800">
                          {p.limits?.organizationSeats || "N/A"}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Features */}
                  {p.features && p.features.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-1.5">
                      {p.features.map((f) => (
                        <span
                          key={f}
                          className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700"
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(p)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition"
                  >
                    <FaEdit className="text-xs" /> Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleActive(p)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition ${
                      p.isActive
                        ? "text-rose-700 bg-rose-50 hover:bg-rose-100"
                        : "text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                    }`}
                  >
                    {p.isActive ? (
                      <>
                        <FaBan className="text-xs" /> Deactivate
                      </>
                    ) : (
                      <>
                        <FaCheckCircle className="text-xs" /> Activate
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: MANUAL PLAN ASSIGNMENT */}
      {activeTab === "assign" && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-6 max-w-2xl">
          <div className="mb-6 pb-4 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">Manually Assign Plan</h3>
            <p className="text-xs text-slate-500 mt-1">
              Override or set the plan for any individual contributor or organization. This action creates an immutable audit event in the platform logs.
            </p>
          </div>

          {assignStatus.success && (
            <div className="p-3.5 mb-5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
              {assignStatus.success}
            </div>
          )}
          {assignStatus.error && (
            <div className="p-3.5 mb-5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              {assignStatus.error}
            </div>
          )}

          <form onSubmit={handleAssignSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Target Entity Type
              </label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                  <input
                    type="radio"
                    name="entityType"
                    value="USER"
                    checked={assignForm.entityType === "USER"}
                    onChange={(e) =>
                      setAssignForm({ ...assignForm, entityType: e.target.value, planId: "" })
                    }
                  />
                  Personal Contributor (User)
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                  <input
                    type="radio"
                    name="entityType"
                    value="ORGANIZATION"
                    checked={assignForm.entityType === "ORGANIZATION"}
                    onChange={(e) =>
                      setAssignForm({ ...assignForm, entityType: e.target.value, planId: "" })
                    }
                  />
                  Publishing Organization
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                {assignForm.entityType === "USER" ? "Contributor User ID" : "Organization ID"}
              </label>
              <input
                type="text"
                required
                placeholder={assignForm.entityType === "USER" ? "e.g. 64b..." : "e.g. 65a..."}
                value={assignForm.entityId}
                onChange={(e) => setAssignForm({ ...assignForm, entityId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Assign Plan
              </label>
              <select
                required
                value={assignForm.planId}
                onChange={(e) => setAssignForm({ ...assignForm, planId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">-- Select Active Plan --</option>
                {plans
                  .filter((p) => p.isActive && p.type === assignForm.entityType)
                  .map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.slug}) — Articles: {p.limits?.publishedArticles}, Storage:{" "}
                      {formatBytes(p.limits?.totalStorageBytes)}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Assignment Reason / Internal Note
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Pilot cohort onboarding / Manual quota increase"
                value={assignForm.reason}
                onChange={(e) => setAssignForm({ ...assignForm, reason: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={assignStatus.loading}
                className="px-5 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-2xs transition disabled:opacity-50"
              >
                {assignStatus.loading ? "Assigning Plan..." : "Execute Plan Assignment"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: AUDIT HISTORY */}
      {activeTab === "events" && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Immutable Subscription Events</h3>
            <span className="text-xs text-slate-500 font-mono">Last 30 events</span>
          </div>

          {events.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No subscription events recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-slate-700 uppercase tracking-wider font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Entity</th>
                    <th className="px-4 py-3">Previous Plan</th>
                    <th className="px-4 py-3">New Plan</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {events.map((evt) => (
                    <tr key={evt._id} className="hover:bg-slate-50 transition">
                      <td className="px-4 py-3 font-mono text-slate-500 whitespace-nowrap">
                        {new Date(evt.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {evt.action}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono whitespace-nowrap">
                        <span className="font-semibold text-slate-800">{evt.entityType}:</span>{" "}
                        {String(evt.entityId).substring(0, 10)}...
                      </td>
                      <td className="px-4 py-3">
                        {evt.previousPlanId?.name || (evt.previousPlanId ? String(evt.previousPlanId).substring(0, 8) : "None")}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {evt.newPlanId?.name || String(evt.newPlanId).substring(0, 8)}
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {evt.actorUserId?.email || (evt.actorUserId ? String(evt.actorUserId).substring(0, 8) : "System")}
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                        {evt.reason || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CREATE / EDIT PLAN MODAL */}
      <Modal
        isOpen={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title={editingPlan ? `Edit Plan: ${editingPlan.name}` : "Create New Plan"}
        size="lg"
      >
        <form onSubmit={handleSavePlan} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Plan Name</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    placeholder="e.g. Personal Pro"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Slug</label>
                  <input
                    type="text"
                    required
                    value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                    placeholder="e.g. personal-pro"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Entity Type</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    disabled={!!editingPlan}
                  >
                    <option value="PERSONAL">PERSONAL</option>
                    <option value="ORGANIZATION">ORGANIZATION</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Display Order</label>
                  <input
                    type="number"
                    value={formData.displayOrder}
                    onChange={(e) => setFormData({ ...formData, displayOrder: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Price</label>
                  <input
                    type="number"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Currency</label>
                  <input
                    type="text"
                    value={formData.currency}
                    onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Period</label>
                  <select
                    value={formData.billingPeriod}
                    onChange={(e) => setFormData({ ...formData, billingPeriod: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="MONTHLY">MONTHLY</option>
                    <option value="ANNUAL">ANNUAL</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <span className="block font-bold text-slate-700 mb-2 uppercase text-[10px] tracking-wider">
                  Resource Limits
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 mb-1">Published Articles Limit</label>
                    <input
                      type="number"
                      required
                      value={formData.publishedArticles}
                      onChange={(e) =>
                        setFormData({ ...formData, publishedArticles: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Images Per Article</label>
                    <input
                      type="number"
                      required
                      value={formData.imagesPerArticle}
                      onChange={(e) =>
                        setFormData({ ...formData, imagesPerArticle: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Storage Allocation (MB)</label>
                    <input
                      type="number"
                      required
                      value={formData.storageMB}
                      onChange={(e) => setFormData({ ...formData, storageMB: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  {formData.type === "ORGANIZATION" && (
                    <div>
                      <label className="block text-slate-600 mb-1">Organization Seats</label>
                      <input
                        type="number"
                        value={formData.organizationSeats}
                        onChange={(e) =>
                          setFormData({ ...formData, organizationSeats: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                        placeholder="e.g. 5"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Features (comma-separated keys)
                </label>
                <input
                  type="text"
                  value={formData.features}
                  onChange={(e) => setFormData({ ...formData, features: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-[11px]"
                  placeholder="BASIC_PUBLISHING, ADVANCED_MEDIA"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPlanModalOpen(false)}
                  className="px-4 py-2 font-semibold text-slate-600 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition"
                >
                  {editingPlan ? "Save Changes" : "Create Plan"}
                </button>
              </div>
            </form>
      </Modal>
    </div>
  );
}
