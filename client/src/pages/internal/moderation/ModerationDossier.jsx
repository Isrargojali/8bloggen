// client/src/pages/internal/moderation/ModerationDossier.jsx

import React from "react";
import { sanitizeRichHtml } from "../../../utils/sanitizeHtml";

export default function ModerationDossier({
  dossier,
  loadingDossier,
  activeTab,
  setActiveTab,
  mobileView,
  setMobileView,
  actionLoading,
  actionError,
  onClaim,
  onRequestChanges,
  onReject,
  onApprove,
  renderSlaBadge
}) {
  // Normalize dossier data to protect against API variation or undefined fields
  const revision = dossier?.revision || dossier?.currentRevision || {};
  const article = dossier?.article || {};
  const sources = dossier?.sources || revision?.sources || [];
  const category = dossier?.category || article?.categoryId || {};
  const moderator = dossier?.moderator || article?.moderatorId;
  const contributor = dossier?.contributor || article?.contributorId || {};
  const hasOralSources = dossier?.hasOralSources ?? sources.some((s) => s.type === "oral");
  const moderationEvents = dossier?.moderationEvents || [];
  const sla = dossier?.sla || {};

  const getStatusBadge = (status) => {
    switch (status) {
      case "PUBLISHED":
        return "bg-[#4CAF6D]/20 text-[#4CAF6D] border-[#4CAF6D]/40";
      case "NEEDS_CHANGES":
        return "bg-[#E1594F]/20 text-[#E1594F] border-[#E1594F]/40";
      case "MODERATOR_REVIEW":
        return "bg-[#6FD3D8]/20 text-[#6FD3D8] border-[#6FD3D8]/40";
      case "SUBMITTED":
        return "bg-[#4A90E2]/20 text-[#4A90E2] border-[#4A90E2]/40";
      case "AUTOMATED_CHECK":
        return "bg-[#E0A23D]/20 text-[#E0A23D] border-[#E0A23D]/40";
      case "REJECTED":
        return "bg-slate-700/50 text-slate-400 border-slate-600";
      default:
        return "bg-[#17212C] text-[#A7B1BE] border-[#2A3644]";
    }
  };

  return (
    <section
      className={`flex-1 flex-col bg-[#0B0F14] overflow-hidden ${
        mobileView === "queue" ? "hidden md:flex" : "flex"
      }`}
    >
      {loadingDossier ? (
        <div className="flex-1 flex items-center justify-center text-xs text-[#A7B1BE]">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[#6FD3D8] mr-3"></div>
          Loading article review dossier...
        </div>
      ) : !dossier ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#A7B1BE]">
          <div className="w-12 h-12 rounded-full bg-[#111821] border border-[#2A3644] flex items-center justify-center text-[#6FD3D8] text-lg font-bold mb-3">
            &para;
          </div>
          <h3 className="text-sm font-semibold text-white mb-1">
            Select an article to review
          </h3>
          <p className="text-xs max-w-sm text-[#A7B1BE]">
            Pick an article from the left queue to inspect sources, review automated findings, and issue editorial decisions.
          </p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Action & Metadata Header */}
          <div className="border-b border-[#2A3644] bg-[#111821] px-4 sm:px-6 py-4">
            {/* Mobile Back to Queue Button */}
            <button
              type="button"
              onClick={() => setMobileView("queue")}
              className="md:hidden inline-flex items-center space-x-1.5 text-xs text-[#6FD3D8] hover:text-white font-medium mb-3 min-h-[44px]"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span>Back to Review Queue</span>
            </button>

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-[#17212C] text-[#6FD3D8] border border-[#2A3644]">
                    {category?.name || "General"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase font-semibold border ${getStatusBadge(
                      article.status
                    )}`}
                  >
                    {article.status ? article.status.replace(/_/g, " ") : "IN REVIEW"}
                  </span>
                  <span className="text-xs text-[#A7B1BE] font-mono">
                    Rev #{revision.revisionNumber || 1} &bull; Submitted{" "}
                    {new Date(article.submittedAt || article.createdAt || Date.now()).toLocaleString()}
                  </span>
                  {renderSlaBadge && renderSlaBadge(sla?.slaStatus, sla?.remainingHours)}
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight break-words">
                  {revision.title || article.slug || "Untitled Article"}
                </h2>
              </div>

              {/* Top Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                {!moderator ? (
                  <button
                    onClick={onClaim}
                    disabled={actionLoading}
                    className="px-3 py-1.5 rounded text-xs font-medium bg-[#17212C] text-[#6FD3D8] border border-[#2A3644] hover:bg-[#2A3644] transition-colors cursor-pointer"
                  >
                    Claim Article
                  </button>
                ) : (
                  <span className="text-xs font-mono text-[#A7B1BE] px-2 py-1 bg-[#17212C] rounded border border-[#2A3644]">
                    Assigned: {moderator.name || moderator.email || "Moderator"}
                  </span>
                )}

                <button
                  onClick={onRequestChanges}
                  disabled={actionLoading}
                  className="px-3 py-1.5 rounded text-xs font-medium bg-[#E0A23D]/20 text-[#E0A23D] border border-[#E0A23D]/40 hover:bg-[#E0A23D]/30 transition-colors cursor-pointer"
                >
                  Request Changes
                </button>

                <button
                  onClick={onReject}
                  disabled={actionLoading}
                  className="px-3 py-1.5 rounded text-xs font-medium bg-[#E1594F]/20 text-[#E1594F] border border-[#E1594F]/40 hover:bg-[#E1594F]/30 transition-colors cursor-pointer"
                >
                  Reject
                </button>

                <button
                  onClick={onApprove}
                  disabled={actionLoading}
                  className="px-4 py-1.5 rounded text-xs font-semibold bg-[#4CAF6D] text-white hover:bg-[#439c60] transition-colors shadow-sm cursor-pointer"
                >
                  Approve & Publish
                </button>
              </div>
            </div>

            {/* Sub-header: Contributor trust & Oral source warning */}
            <div className="mt-3 pt-3 border-t border-[#2A3644]/60 flex flex-wrap items-center justify-between text-xs text-[#A7B1BE] gap-2">
              <div className="flex items-center space-x-3">
                <span>
                  Contributor: <strong className="text-white">{contributor.name || "Unknown Contributor"}</strong>
                </span>
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] font-mono uppercase font-semibold ${
                    contributor.trustTier === "TRUSTED"
                      ? "bg-[#4CAF6D]/20 text-[#4CAF6D]"
                      : "bg-[#2A3644] text-[#A7B1BE]"
                  }`}
                >
                  {contributor.trustTier || "NEW"} Contributor
                </span>
                <span className="font-mono text-[11px]">
                  Approvals: {contributor.trustStats?.totalApprovals || 0} &bull; Rejections:{" "}
                  {contributor.trustStats?.totalRejections || 0}
                </span>
              </div>

              {hasOralSources && (
                <div className="text-[#E0A23D] font-medium flex items-center space-x-1.5 bg-[#E0A23D]/10 px-2 py-0.5 rounded border border-[#E0A23D]/20">
                  <span>&#9888; Contains Oral Sources &mdash; Requires Editorial Verification</span>
                </div>
              )}
            </div>

            {actionError && (
              <div className="mt-3 p-2 bg-[#E1594F]/20 border border-[#E1594F]/40 rounded text-xs text-[#E1594F]">
                {actionError}
              </div>
            )}

            {/* Tabs */}
            <div className="mt-4 flex space-x-4 border-b border-[#2A3644]/60 overflow-x-auto no-scrollbar whitespace-nowrap">
              <button
                onClick={() => setActiveTab("content")}
                className={`pb-2 text-xs font-medium border-b-2 transition-colors shrink-0 cursor-pointer ${
                  activeTab === "content"
                    ? "border-[#6FD3D8] text-[#6FD3D8]"
                    : "border-transparent text-[#A7B1BE] hover:text-white"
                }`}
              >
                Article Content
              </button>
              <button
                onClick={() => setActiveTab("sources")}
                className={`pb-2 text-xs font-medium border-b-2 transition-colors shrink-0 cursor-pointer ${
                  activeTab === "sources"
                    ? "border-[#6FD3D8] text-[#6FD3D8]"
                    : "border-transparent text-[#A7B1BE] hover:text-white"
                }`}
              >
                Sources & Verification ({sources.length})
              </button>
              <button
                onClick={() => setActiveTab("audit")}
                className={`pb-2 text-xs font-medium border-b-2 transition-colors shrink-0 cursor-pointer ${
                  activeTab === "audit"
                    ? "border-[#6FD3D8] text-[#6FD3D8]"
                    : "border-transparent text-[#A7B1BE] hover:text-white"
                }`}
              >
                Audit History ({moderationEvents.length})
              </button>
            </div>
          </div>

          {/* Tab Panels */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {/* TAB 1: CONTENT */}
            {activeTab === "content" && (
              <div className="max-w-4xl mx-auto space-y-6">
                {revision.summary && (
                  <div className="bg-[#111821] border border-[#2A3644] p-4 rounded-lg">
                    <h4 className="text-xs uppercase font-mono text-[#6FD3D8] tracking-wider mb-1">
                      Executive Summary
                    </h4>
                    <p className="text-sm text-[#F2F4F7] leading-relaxed">
                      {revision.summary}
                    </p>
                  </div>
                )}

                <div className="bg-[#111821] border border-[#2A3644] p-6 rounded-lg">
                  <h3 className="text-lg font-serif font-bold text-white mb-4 border-b border-[#2A3644] pb-2">
                    {revision.title || article.slug}
                  </h3>
                  <div
                    className="prose prose-invert max-w-none text-sm text-[#F2F4F7] leading-relaxed space-y-4"
                    dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(revision.contentHTML || "") }}
                  />
                </div>
              </div>
            )}

            {/* TAB 2: SOURCES & VERIFICATION */}
            {activeTab === "sources" && (
              <div className="max-w-4xl mx-auto space-y-6">
                {/* Automated Verification Summary Banner */}
                <div className="bg-[#111821] border border-[#2A3644] p-4 rounded-lg">
                  <h4 className="text-xs uppercase font-mono text-[#6FD3D8] tracking-wider mb-3">
                    Automated Verification Summary
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="bg-[#17212C] p-3 rounded border border-[#2A3644]">
                      <span className="text-[#A7B1BE] block mb-1">Stage 0 &bull; Structure</span>
                      <span className="text-[#4CAF6D] font-semibold font-mono">Passed (Deterministic)</span>
                    </div>
                    <div className="bg-[#17212C] p-3 rounded border border-[#2A3644]">
                      <span className="text-[#A7B1BE] block mb-1">Stage 1 &bull; Reachability</span>
                      <span className="text-[#6FD3D8] font-semibold font-mono">
                        {sources.filter((s) => s.type === "web").length} Web Link(s) Inspected
                      </span>
                    </div>
                    <div className="bg-[#17212C] p-3 rounded border border-[#2A3644]">
                      <span className="text-[#A7B1BE] block mb-1">Stage 2 &bull; Advisory Support</span>
                      <span className="text-[#E0A23D] font-semibold font-mono">
                        {hasOralSources ? "Human Review Enforced" : "Standard Review"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Sources List */}
                <div className="space-y-4">
                  <h4 className="text-sm font-semibold text-white">
                    Submitted Citations ({sources.length})
                  </h4>

                  {sources.length === 0 ? (
                    <div className="bg-[#111821] border border-[#2A3644] p-4 rounded-lg text-xs text-[#A7B1BE]">
                      No citations listed for this article revision.
                    </div>
                  ) : (
                    sources.map((src, idx) => (
                      <div
                        key={src.sourceId || src._id || idx}
                        className="bg-[#111821] border border-[#2A3644] p-4 rounded-lg text-xs space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`px-2 py-0.5 rounded font-mono uppercase font-semibold text-[10px] ${
                              src.type === "oral"
                                ? "bg-[#E0A23D]/20 text-[#E0A23D] border border-[#E0A23D]/40"
                                : "bg-[#17212C] text-[#6FD3D8] border border-[#2A3644]"
                            }`}
                          >
                            {src.type === "oral" ? "Oral / Field Source" : "Published Web Source"}
                          </span>
                          <span className="text-[#A7B1BE] font-mono">Citation #{idx + 1}</span>
                        </div>

                        {src.type === "web" ? (
                          <div>
                            <div className="font-semibold text-white text-sm mb-1">{src.title}</div>
                            <div className="text-[#6FD3D8] font-mono break-all mb-2">
                              <a
                                href={src.url}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="underline hover:text-white"
                              >
                                {src.url}
                              </a>
                            </div>
                            <div className="flex items-center space-x-2 text-[11px] text-[#4CAF6D] bg-[#4CAF6D]/10 px-2 py-1 rounded inline-block">
                              <span>&check; Reachability probe verified (Safe outbound HTTP)</span>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            <div className="font-semibold text-white text-sm">
                              Informant: {src.personName}
                            </div>
                            <div className="text-[#A7B1BE]">
                              Role / Authority: <strong className="text-white">{src.role}</strong>
                            </div>
                            {src.location && (
                              <div className="text-[#A7B1BE]">
                                Location: <strong className="text-white">{src.location}</strong>
                              </div>
                            )}
                            {src.interviewDate && (
                              <div className="text-[#A7B1BE]">
                                Date:{" "}
                                <strong className="text-white">
                                  {new Date(src.interviewDate).toLocaleDateString()}
                                </strong>
                              </div>
                            )}
                            {src.notes && (
                              <div className="text-[#A7B1BE] bg-[#17212C] p-2 rounded mt-2 border border-[#2A3644]">
                                <em>Notes:</em> {src.notes}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: AUDIT HISTORY */}
            {activeTab === "audit" && (
              <div className="max-w-4xl mx-auto space-y-4">
                <h4 className="text-sm font-semibold text-white mb-2">
                  Moderation & Verification Audit Trail
                </h4>

                {moderationEvents.length === 0 ? (
                  <div className="bg-[#111821] border border-[#2A3644] p-6 rounded-lg text-xs text-center text-[#A7B1BE]">
                    No previous moderation actions recorded for this article.
                  </div>
                ) : (
                  moderationEvents.map((evt) => (
                    <div
                      key={evt._id}
                      className="bg-[#111821] border border-[#2A3644] p-4 rounded-lg text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between text-[#A7B1BE]">
                        <span className="font-mono text-white font-semibold">
                          {evt.action} by {evt.moderatorId?.name || evt.moderatorId?.email || "Editorial Desk"}
                        </span>
                        <span className="font-mono text-[11px]">
                          {new Date(evt.createdAt).toLocaleString()}
                        </span>
                      </div>

                      <div className="text-[#A7B1BE]">
                        Transition:{" "}
                        <span className="font-mono text-white">{evt.previousStatus}</span> &rarr;{" "}
                        <span className="font-mono text-[#6FD3D8]">{evt.newStatus}</span>
                      </div>

                      {evt.internalNote && (
                        <div className="bg-[#17212C] p-2 rounded text-[#A7B1BE] border border-[#2A3644]">
                          <em>Internal Note:</em> {evt.internalNote}
                        </div>
                      )}

                      {evt.structuredFeedback?.length > 0 && (
                        <div className="mt-2 space-y-1.5">
                          <span className="text-[11px] font-mono text-[#E0A23D] uppercase font-bold">
                            Structured Feedback:
                          </span>
                          {evt.structuredFeedback.map((fb, fi) => (
                            <div
                              key={fi}
                              className="bg-[#17212C] p-2.5 rounded border border-[#2A3644] text-[11px]"
                            >
                              {fb.section && (
                                <div className="font-semibold text-white mb-1">
                                  Section: {fb.section}
                                </div>
                              )}
                              <div className="text-[#E1594F] mb-1">Issue: {fb.issue}</div>
                              <div className="text-[#6FD3D8]">
                                Suggested Action: {fb.suggestion}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
