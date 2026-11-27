// client/src/pages/internal/ModerationQueuePage.jsx

import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  getModerationQueue,
  getArticleForReview,
  claimArticle,
  approveArticle,
  requestChanges,
  rejectArticle
} from "../../features/moderation/api/moderationApi";
import ModerationDossier from "./moderation/ModerationDossier";
import Modal from "../../components/common/Modal";

export default function ModerationQueuePage() {
  const { articleId: routeArticleId } = useParams();
  const navigate = useNavigate();

  // Queue state
  const [queue, setQueue] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [counts, setCounts] = useState({ pending: 0, needsChanges: 0, published: 0, all: 0 });
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("PENDING"); // PENDING | NEEDS_CHANGES | ALL | PUBLISHED
  const [searchQuery, setSearchQuery] = useState("");

  // Selected article review dossier
  const [selectedId, setSelectedId] = useState(routeArticleId || null);
  const [dossier, setDossier] = useState(null);
  const [loadingDossier, setLoadingDossier] = useState(false);
  const [activeTab, setActiveTab] = useState("content"); // content | sources | audit
  const [mobileView, setMobileView] = useState(routeArticleId ? "dossier" : "queue"); // queue | dossier

  // Modals & form state
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showApproveConfirm, setShowApproveConfirm] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");

  // Structured feedback form
  const [feedbackItems, setFeedbackItems] = useState([
    { section: "", issue: "", suggestion: "" }
  ]);
  const [internalNote, setInternalNote] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  // Load queue
  const fetchQueue = useCallback(async () => {
    try {
      setLoadingQueue(true);
      const params = { page: pagination.page, pageSize: 30 };
      if (categoryFilter) params.category = categoryFilter;
      if (statusFilter) params.status = statusFilter;

      const data = await getModerationQueue(params);
      setQueue(data.queue || []);
      if (data.counts) {
        setCounts(data.counts);
      }
      setPagination(data.pagination || { page: 1, total: 0, totalPages: 1 });

      // If routeArticleId is provided or nothing is selected and items exist, select first
      if (routeArticleId) {
        setSelectedId(routeArticleId);
      } else if (!selectedId && data.queue?.length > 0) {
        setSelectedId(data.queue[0]._id);
      }
    } catch (err) {
      console.error("Failed to load queue:", err);
    } finally {
      setLoadingQueue(false);
    }
  }, [categoryFilter, statusFilter, pagination.page, routeArticleId, selectedId]);

  useEffect(() => {
    fetchQueue();
  }, [fetchQueue]);

  // Load article review dossier when selectedId changes
  useEffect(() => {
    if (!selectedId) {
      setDossier(null);
      return;
    }

    let isMounted = true;
    const fetchDossier = async () => {
      try {
        setLoadingDossier(true);
        setActionError("");
        const data = await getArticleForReview(selectedId);
        if (isMounted) {
          setDossier(data);
        }
      } catch (err) {
        console.error("Failed to load article dossier:", err);
        if (isMounted) {
          setActionError("Failed to load article review dossier.");
        }
      } finally {
        if (isMounted) setLoadingDossier(false);
      }
    };

    fetchDossier();
    return () => {
      isMounted = false;
    };
  }, [selectedId]);

  // Sync route param with selectedId and mobileView
  useEffect(() => {
    if (routeArticleId) {
      setSelectedId(routeArticleId);
      setMobileView("dossier");
    }
  }, [routeArticleId]);

  // Handle select article
  const handleSelectArticle = (id) => {
    setSelectedId(id);
    setMobileView("dossier");
    navigate(`/internal/moderation/${id}`, { replace: true });
  };

  // Claim article
  const handleClaim = async () => {
    if (!selectedId) return;
    try {
      setActionLoading(true);
      await claimArticle(selectedId);
      await fetchQueue();
      // Reload dossier
      const updated = await getArticleForReview(selectedId);
      setDossier(updated);
    } catch (err) {
      setActionError(err.response?.data?.error || "Failed to claim article.");
    } finally {
      setActionLoading(false);
    }
  };

  // Approve article
  const handleApprove = async () => {
    if (!dossier) return;
    try {
      setActionLoading(true);
      setActionError("");
      const revisionId =
        dossier.revision?._id ||
        dossier.currentRevision?._id ||
        dossier.article?.currentRevisionId;

      await approveArticle(dossier.article._id, {
        revisionId,
        internalNote
      });
      setShowApproveConfirm(false);
      setInternalNote("");
      await fetchQueue();
      // Clear selected or select next
      const remaining = queue.filter((item) => item._id !== dossier.article._id);
      if (remaining.length > 0) {
        handleSelectArticle(remaining[0]._id);
      } else {
        setSelectedId(null);
        setDossier(null);
      }
    } catch (err) {
      setActionError(err.response?.data?.error || "Failed to approve article.");
    } finally {
      setActionLoading(false);
    }
  };

  // Request Changes with structured feedback
  const handleRequestChanges = async (e) => {
    e.preventDefault();
    if (!dossier) return;

    // Validate structured feedback
    const validItems = feedbackItems.filter(
      (item) => item.issue.trim() && item.suggestion.trim()
    );
    if (validItems.length === 0) {
      setActionError("Please provide at least one specific issue and suggested action.");
      return;
    }

    try {
      setActionLoading(true);
      setActionError("");
      const revisionId =
        dossier.revision?._id ||
        dossier.currentRevision?._id ||
        dossier.article?.currentRevisionId;

      await requestChanges(dossier.article._id, {
        revisionId,
        structuredFeedback: validItems,
        internalNote
      });
      setShowRequestModal(false);
      setFeedbackItems([{ section: "", issue: "", suggestion: "" }]);
      setInternalNote("");
      await fetchQueue();
      const remaining = queue.filter((item) => item._id !== dossier.article._id);
      if (remaining.length > 0) {
        handleSelectArticle(remaining[0]._id);
      } else {
        setSelectedId(null);
        setDossier(null);
      }
    } catch (err) {
      setActionError(err.response?.data?.error || "Failed to submit change requests.");
    } finally {
      setActionLoading(false);
    }
  };

  // Reject article
  const handleReject = async (e) => {
    e.preventDefault();
    if (!dossier) return;

    if (!rejectionReason.trim()) {
      setActionError("A clear rejection reason is required.");
      return;
    }

    try {
      setActionLoading(true);
      setActionError("");
      const revisionId =
        dossier.revision?._id ||
        dossier.currentRevision?._id ||
        dossier.article?.currentRevisionId;

      await rejectArticle(dossier.article._id, {
        revisionId,
        reason: rejectionReason,
        internalNote
      });
      setShowRejectModal(false);
      setRejectionReason("");
      setInternalNote("");
      await fetchQueue();
      const remaining = queue.filter((item) => item._id !== dossier.article._id);
      if (remaining.length > 0) {
        handleSelectArticle(remaining[0]._id);
      } else {
        setSelectedId(null);
        setDossier(null);
      }
    } catch (err) {
      setActionError(err.response?.data?.error || "Failed to reject article.");
    } finally {
      setActionLoading(false);
    }
  };

  // Structured feedback form handlers
  const addFeedbackItem = () => {
    setFeedbackItems([...feedbackItems, { section: "", issue: "", suggestion: "" }]);
  };

  const removeFeedbackItem = (idx) => {
    if (feedbackItems.length <= 1) return;
    setFeedbackItems(feedbackItems.filter((_, i) => i !== idx));
  };

  const updateFeedbackItem = (idx, field, val) => {
    const next = [...feedbackItems];
    next[idx][field] = val;
    setFeedbackItems(next);
  };

  // Helper for SLA badge styling
  const renderSlaBadge = (slaStatus, remainingHours) => {
    if (slaStatus === "OVERDUE") {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-[#E1594F]/20 text-[#E1594F] border border-[#E1594F]/40 font-semibold animate-pulse">
          OVERDUE ({remainingHours}h)
        </span>
      );
    }
    if (slaStatus === "APPROACHING") {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-[#E0A23D]/20 text-[#E0A23D] border border-[#E0A23D]/40 font-semibold">
          SLA: {remainingHours}h left
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-[#17212C] text-[#A7B1BE] border border-[#2A3644]">
        SLA: {remainingHours}h left
      </span>
    );
  };

  const getItemStatusBadge = (status) => {
    switch (status) {
      case "MODERATOR_REVIEW":
        return { text: "Review", class: "bg-[#6FD3D8]/20 text-[#6FD3D8] border-[#6FD3D8]/40" };
      case "SUBMITTED":
        return { text: "Submitted", class: "bg-[#4A90E2]/20 text-[#4A90E2] border-[#4A90E2]/40" };
      case "AUTOMATED_CHECK":
        return { text: "Verifying", class: "bg-[#E0A23D]/20 text-[#E0A23D] border-[#E0A23D]/40" };
      case "NEEDS_CHANGES":
        return { text: "Flagged", class: "bg-[#E1594F]/20 text-[#E1594F] border-[#E1594F]/40" };
      case "PUBLISHED":
        return { text: "Live", class: "bg-[#4CAF6D]/20 text-[#4CAF6D] border-[#4CAF6D]/40" };
      default:
        return { text: status, class: "bg-[#17212C] text-[#A7B1BE] border-[#2A3644]" };
    }
  };

  const filteredQueue = queue.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const titleMatch = (item.title || "").toLowerCase().includes(q);
    const authorMatch = (item.contributor?.name || "").toLowerCase().includes(q);
    const categoryMatch = (item.category?.name || "").toLowerCase().includes(q);
    return titleMatch || authorMatch || categoryMatch;
  });

  const activeRevision = dossier?.revision || dossier?.currentRevision || {};

  return (
    <div className="flex-1 flex flex-col md:flex-row h-[calc(100vh-64px-37px)] overflow-hidden">
      {/* ------------------------------------------------------------- */}
      {/* LEFT COLUMN: Queue List                                       */}
      {/* ------------------------------------------------------------- */}
      <aside
        className={`w-full md:w-96 lg:w-[440px] bg-[#111821] border-r border-[#2A3644] flex-col h-full overflow-hidden ${
          mobileView === "dossier" ? "hidden md:flex" : "flex"
        }`}
      >
        {/* Queue Header & Filters */}
        <div className="p-4 border-b border-[#2A3644] bg-[#111821] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-base font-semibold text-white tracking-tight">
                Review Queue
              </h1>
              <p className="text-xs text-[#A7B1BE]">
                {pagination.total} submission{pagination.total === 1 ? "" : "s"} under editorial workflow
              </p>
            </div>
            <button
              onClick={fetchQueue}
              className="text-xs text-[#6FD3D8] hover:text-white px-2.5 py-1 rounded bg-[#17212C] border border-[#2A3644] hover:bg-[#2A3644] transition-all cursor-pointer font-medium"
              title="Refresh Queue"
            >
              Refresh
            </button>
          </div>

          {/* Status Tabs */}
          <div className="grid grid-cols-4 gap-1 bg-[#0B0F14] p-1 rounded border border-[#2A3644] text-[11px] font-medium">
            <button
              onClick={() => setStatusFilter("PENDING")}
              className={`py-1.5 rounded text-center transition-all cursor-pointer flex items-center justify-center gap-1 ${
                statusFilter === "PENDING"
                  ? "bg-[#17212C] text-[#6FD3D8] font-semibold border border-[#2A3644]"
                  : "text-[#A7B1BE] hover:text-white"
              }`}
            >
              <span>Pending</span>
              <span className="text-[10px] px-1 py-0.2 rounded bg-[#2A3644]/80 text-[#6FD3D8] font-mono">
                {counts.pending}
              </span>
            </button>
            <button
              onClick={() => setStatusFilter("NEEDS_CHANGES")}
              className={`py-1.5 rounded text-center transition-all cursor-pointer flex items-center justify-center gap-1 ${
                statusFilter === "NEEDS_CHANGES"
                  ? "bg-[#17212C] text-[#E1594F] font-semibold border border-[#2A3644]"
                  : "text-[#A7B1BE] hover:text-white"
              }`}
            >
              <span>Flagged</span>
              <span className="text-[10px] px-1 py-0.2 rounded bg-[#2A3644]/80 text-[#E1594F] font-mono">
                {counts.needsChanges}
              </span>
            </button>
            <button
              onClick={() => setStatusFilter("ALL")}
              className={`py-1.5 rounded text-center transition-all cursor-pointer flex items-center justify-center gap-1 ${
                statusFilter === "ALL"
                  ? "bg-[#17212C] text-white font-semibold border border-[#2A3644]"
                  : "text-[#A7B1BE] hover:text-white"
              }`}
            >
              <span>All</span>
              <span className="text-[10px] px-1 py-0.2 rounded bg-[#2A3644]/80 text-white font-mono">
                {counts.all}
              </span>
            </button>
            <button
              onClick={() => setStatusFilter("PUBLISHED")}
              className={`py-1.5 rounded text-center transition-all cursor-pointer flex items-center justify-center gap-1 ${
                statusFilter === "PUBLISHED"
                  ? "bg-[#17212C] text-[#4CAF6D] font-semibold border border-[#2A3644]"
                  : "text-[#A7B1BE] hover:text-white"
              }`}
            >
              <span>Live</span>
              <span className="text-[10px] px-1 py-0.2 rounded bg-[#2A3644]/80 text-[#4CAF6D] font-mono">
                {counts.published}
              </span>
            </button>
          </div>

          {/* Search and Category Filter Row */}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title / author..."
              className="text-xs bg-[#17212C] text-white border border-[#2A3644] rounded px-2.5 py-1.5 focus:outline-none focus:border-[#6FD3D8]"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="text-xs bg-[#17212C] text-white border border-[#2A3644] rounded px-2.5 py-1.5 focus:outline-none focus:border-[#6FD3D8]"
            >
              <option value="">All Categories</option>
              <option value="history">History & Heritage</option>
              <option value="geography">Geography & Environment</option>
              <option value="culture">Culture & Society</option>
              <option value="biodiversity">Biodiversity & Ecology</option>
              <option value="economy">Economy & Infrastructure</option>
              <option value="governance">Governance & Policy</option>
            </select>
          </div>
        </div>

        {/* Queue Items Scrollable List */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#2A3644]/50">
          {loadingQueue ? (
            <div className="p-8 text-center text-xs text-[#A7B1BE]">
              <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-[#6FD3D8] mx-auto mb-2"></div>
              Loading queue...
            </div>
          ) : filteredQueue.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#A7B1BE] space-y-1">
              <p className="font-medium text-white">No articles found in this filter.</p>
              <p className="text-[11px]">
                {statusFilter === "PENDING"
                  ? "All pending contributor submissions have been addressed."
                  : "Try switching tabs or adjusting search criteria."}
              </p>
            </div>
          ) : (
            filteredQueue.map((item) => {
              const isSelected = item._id === selectedId;
              const badge = getItemStatusBadge(item.status);
              return (
                <div
                  key={item._id}
                  onClick={() => handleSelectArticle(item._id)}
                  className={`p-4 cursor-pointer transition-all ${
                    isSelected
                      ? "bg-[#17212C] border-l-4 border-l-[#6FD3D8]"
                      : "hover:bg-[#17212C]/60 border-l-4 border-l-transparent"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono text-[#6FD3D8] font-medium uppercase truncate max-w-[140px]">
                        {item.category?.name || "General"}
                      </span>
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] font-mono uppercase font-semibold border ${badge.class}`}
                      >
                        {badge.text}
                      </span>
                    </div>
                    {renderSlaBadge(item.sla?.slaStatus, item.sla?.remainingHours)}
                  </div>

                  <h3 className="text-sm font-medium text-white line-clamp-2 mb-2">
                    {item.title}
                  </h3>

                  <div className="flex items-center justify-between text-xs text-[#A7B1BE]">
                    <div className="flex items-center space-x-1.5">
                      <span>{item.contributor?.name}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] font-mono uppercase font-semibold ${
                          item.contributor?.trustTier === "TRUSTED"
                            ? "bg-[#4CAF6D]/20 text-[#4CAF6D]"
                            : "bg-[#2A3644] text-[#A7B1BE]"
                        }`}
                      >
                        {item.contributor?.trustTier || "NEW"}
                      </span>
                    </div>
                    <span className="font-mono text-[11px]">
                      {new Date(item.submittedAt).toLocaleDateString()}
                    </span>
                  </div>

                  {/* Badges row: Oral source, source count */}
                  <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                    {item.hasOralSources && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#E0A23D]/20 text-[#E0A23D] border border-[#E0A23D]/30">
                        Oral Source &bull; Human Review
                      </span>
                    )}
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#111821] text-[#A7B1BE] border border-[#2A3644]">
                      {item.sourceCount} source{item.sourceCount === 1 ? "" : "s"}
                    </span>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#111821] text-[#A7B1BE] border border-[#2A3644]">
                      Rev #{item.revisionNumber}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* ------------------------------------------------------------- */}
      {/* RIGHT COLUMN: Review Panel (Extracted to ModerationDossier)  */}
      {/* ------------------------------------------------------------- */}
      <ModerationDossier
        dossier={dossier}
        loadingDossier={loadingDossier}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        mobileView={mobileView}
        setMobileView={setMobileView}
        actionLoading={actionLoading}
        actionError={actionError}
        onClaim={handleClaim}
        onRequestChanges={() => setShowRequestModal(true)}
        onReject={() => setShowRejectModal(true)}
        onApprove={() => setShowApproveConfirm(true)}
        renderSlaBadge={renderSlaBadge}
      />

      {/* ------------------------------------------------------------- */}
      {/* MODAL: APPROVE & PUBLISH CONFIRMATION                         */}
      {/* ------------------------------------------------------------- */}
      {dossier && (
        <Modal
          isOpen={showApproveConfirm}
          onClose={() => setShowApproveConfirm(false)}
          title="Confirm Publication"
          size="sm"
          footer={
            <>
              <button
                type="button"
                onClick={() => setShowApproveConfirm(false)}
                className="px-3 py-1.5 rounded text-xs text-slate-600 hover:text-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApprove}
                disabled={actionLoading}
                className="px-4 py-1.5 rounded text-xs font-semibold bg-[#4CAF6D] text-white hover:bg-[#439c60] disabled:opacity-50 cursor-pointer shadow-sm"
              >
                {actionLoading ? "Publishing..." : "Confirm & Publish"}
              </button>
            </>
          }
        >
          <div className="space-y-4 text-xs text-slate-700">
            <p>
              You are approving revision{" "}
              <strong className="text-slate-900">#{activeRevision.revisionNumber || 1}</strong> of{" "}
              <strong className="text-slate-900">&ldquo;{activeRevision.title || dossier.article?.slug}&rdquo;</strong>.
              This will atomically mark the article as <strong>PUBLISHED</strong> and make this revision the live canonical text.
            </p>
            <div>
              <label className="block text-slate-600 mb-1 font-medium">
                Internal Note (Optional):
              </label>
              <textarea
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
                placeholder="Editorial reason, verified citations, or special sign-off note..."
                rows={3}
                className="w-full bg-slate-50 text-slate-900 border border-slate-300 rounded p-2 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        </Modal>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: REQUEST CHANGES (STRUCTURED FEEDBACK)                   */}
      {/* ------------------------------------------------------------- */}
      <Modal
        isOpen={showRequestModal}
        onClose={() => setShowRequestModal(false)}
        title="Request Editorial Changes"
        description="Provide specific, actionable feedback for the contributor. The article will transition to NEEDS_CHANGES."
        size="lg"
      >
        <form onSubmit={handleRequestChanges} className="space-y-4 text-xs">
          {feedbackItems.map((item, idx) => (
            <div
              key={idx}
              className="bg-slate-50 border border-slate-200 p-3 rounded space-y-2 relative"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] text-blue-600 uppercase font-semibold">
                  Feedback Item #{idx + 1}
                </span>
                {feedbackItems.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeFeedbackItem(idx)}
                    className="text-red-600 hover:text-red-700 text-[11px] cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">
                  Section / Claim:
                </label>
                <input
                  type="text"
                  value={item.section}
                  onChange={(e) => updateFeedbackItem(idx, "section", e.target.value)}
                  placeholder="e.g. Early History / Section 2"
                  className="w-full bg-white text-slate-900 border border-slate-300 rounded px-2.5 py-1.5 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">
                  Specific Issue: <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={item.issue}
                  onChange={(e) => updateFeedbackItem(idx, "issue", e.target.value)}
                  placeholder="e.g. The fort construction date lacks supporting citation in historical sources."
                  rows={2}
                  required
                  className="w-full bg-white text-slate-900 border border-slate-300 rounded px-2.5 py-1.5 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">
                  Suggested Action: <span className="text-green-600">*</span>
                </label>
                <textarea
                  value={item.suggestion}
                  onChange={(e) => updateFeedbackItem(idx, "suggestion", e.target.value)}
                  placeholder="e.g. Add citation to British colonial gazetteer or archeological survey report."
                  rows={2}
                  required
                  className="w-full bg-white text-slate-900 border border-slate-300 rounded px-2.5 py-1.5 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={addFeedbackItem}
            className="w-full py-2 bg-slate-100 text-blue-600 border border-dashed border-slate-300 rounded hover:border-blue-500 transition-colors font-medium cursor-pointer"
          >
            + Add Another Feedback Item
          </button>

          <div>
            <label className="block text-[11px] text-slate-600 mb-0.5">
              Internal Editorial Note (Staff Only):
            </label>
            <input
              type="text"
              value={internalNote}
              onChange={(e) => setInternalNote(e.target.value)}
              placeholder="Private note for audit trail..."
              className="w-full bg-white text-slate-900 border border-slate-300 rounded px-2.5 py-1.5 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setShowRequestModal(false)}
              className="px-3 py-1.5 rounded text-xs text-slate-600 hover:text-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading}
              className="px-4 py-1.5 rounded text-xs font-semibold bg-amber-500 text-slate-950 hover:bg-amber-600 disabled:opacity-50 cursor-pointer"
            >
              {actionLoading ? "Sending..." : "Send Change Request"}
            </button>
          </div>
        </form>
      </Modal>

      {/* ------------------------------------------------------------- */}
      {/* MODAL: REJECT ARTICLE                                         */}
      {/* ------------------------------------------------------------- */}
      <Modal
        isOpen={showRejectModal}
        onClose={() => setShowRejectModal(false)}
        title="Reject Article"
        description="This article will be marked as REJECTED. The author will see a non-sensitive summary of this reason and may create a fresh draft."
        size="sm"
      >
        <form onSubmit={handleReject} className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-600 mb-1 font-medium">
              Rejection Reason: <span className="text-red-500">*</span>
            </label>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Promotional text, unsubstantiated claims not meeting regional encyclopedic standards, or copyright violations."
              rows={4}
              required
              className="w-full bg-white text-slate-900 border border-slate-300 rounded p-2 focus:outline-none focus:border-red-500"
            />
          </div>

          <div>
            <label className="block text-slate-600 mb-1 font-medium">
              Internal Note (Optional):
            </label>
            <input
              type="text"
              value={internalNote}
              onChange={(e) => setInternalNote(e.target.value)}
              placeholder="Private internal context..."
              className="w-full bg-white text-slate-900 border border-slate-300 rounded p-2 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setShowRejectModal(false)}
              className="px-3 py-1.5 rounded text-xs text-slate-600 hover:text-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading}
              className="px-4 py-1.5 rounded text-xs font-semibold bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
            >
              {actionLoading ? "Rejecting..." : "Confirm Rejection"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
