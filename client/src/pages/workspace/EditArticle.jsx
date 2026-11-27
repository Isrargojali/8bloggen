// client/src/pages/workspace/EditArticle.jsx

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, Link, useLocation } from "react-router-dom";
import {
  getArticle,
  updateArticle,
  submitArticle,
  getCategories
} from "../../features/articles/api/articleApi";
import CategorySelector from "../../features/articles/components/CategorySelector";
import ArticleEditor from "../../features/articles/components/ArticleEditor";
import AiAssistantPanel from "../../features/aiAssistant/components/AiAssistantPanel";
import SourceList from "../../features/articles/components/sources/SourceList";
import SubmissionReadiness from "../../features/articles/components/SubmissionReadiness";
import ArticleStatusBadge from "../../features/articles/components/ArticleStatusBadge";
import MediaPickerModal from "../../features/media/components/MediaPickerModal";
import {
  FaArrowLeft,
  FaCheckCircle,
  FaExclamationCircle,
  FaUnlock,
  FaLock,
  FaHistory,
  FaBuilding,
  FaUser,
  FaCamera,
  FaTimes,
  FaImage
} from "react-icons/fa";

export default function EditArticle() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const editorRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState([]);

  // Article and Revision data
  const [article, setArticle] = useState(null);
  const [revisionNumber, setRevisionNumber] = useState(1);
  const [status, setStatus] = useState("DRAFT");

  // Form Fields
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [summary, setSummary] = useState("");
  const [contentHTML, setContentHTML] = useState("<p></p>");
  const [sources, setSources] = useState([]);
  const [coverMedia, setCoverMedia] = useState(null);
  const [mediaPickerMode, setMediaPickerMode] = useState(null); // "cover" | "body"

  // Autosave and UI states
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveStatusText, setSaveStatusText] = useState("");
  const [errorMessage, setErrorMessage] = useState(null);
  const [serverErrors, setServerErrors] = useState([]);
  const [submittedArticle, setSubmittedArticle] = useState(null);
  const [flashMessage, setFlashMessage] = useState(location.state?.flashMessage || null);

  // Locking state for in-review / published / rejected articles
  const [isLockedForReview, setIsLockedForReview] = useState(false);
  const [latestModeration, setLatestModeration] = useState(null);

  // Autosave ref to avoid initial load trigger
  const isInitialLoad = useRef(true);
  const autosaveTimer = useRef(null);

  // Load article and categories
  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [cats, articleData] = await Promise.all([
          getCategories(),
          getArticle(id)
        ]);

        setCategories(cats);

        const art = articleData.article;
        const rev = articleData.currentRevision;

        setArticle(art);
        setStatus(art.status);
        setCategoryId(art.categoryId?._id || art.categoryId || "");
        setLatestModeration(articleData.latestModeration || null);

        if (art.coverMediaId) {
          setCoverMedia(typeof art.coverMediaId === "object" ? art.coverMediaId : null);
        }

        // Locked if awaiting review or terminal state, unlocked if DRAFT or NEEDS_CHANGES
        if (["SUBMITTED", "AUTOMATED_CHECK", "MODERATOR_REVIEW", "PUBLISHED", "REJECTED"].includes(art.status)) {
          setIsLockedForReview(true);
        } else {
          setIsLockedForReview(false);
        }

        if (rev) {
          setTitle(rev.title || "");
          setSummary(rev.summary || "");
          setContentHTML(rev.contentHTML || "<p></p>");
          setSources(rev.sources || []);
          setRevisionNumber(rev.revisionNumber || 1);
        }
      } catch (err) {
        console.error("Failed to load article:", err);
        setErrorMessage(
          err.response?.status === 404
            ? "Article not found."
            : err.response?.status === 403
            ? "Access denied. You cannot edit another user's draft."
            : "Failed to load article draft."
        );
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [id]);

  // Save draft logic (used both by explicit Save and Autosave)
  const saveDraft = useCallback(
    async (isAuto = false) => {
      if (!id || isLockedForReview) return;
      if (!title.trim()) return;

      try {
        setIsSaving(true);
        if (isAuto) {
          setSaveStatusText("Saving...");
        }

        const res = await updateArticle(id, {
          title: title.trim(),
          categoryId,
          summary: summary.trim(),
          contentHTML,
          sources,
          coverMediaId: coverMedia ? coverMedia._id : null
        });

        // If it was submitted, saving returns it to DRAFT
        if (res.article?.status) {
          setStatus(res.article.status);
          if (res.article.status === "DRAFT") {
            setIsLockedForReview(false);
          }
        }

        const now = new Date();
        const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        setSaveStatusText(`Saved at ${timeStr}`);
        setErrorMessage(null);
        setServerErrors([]);
      } catch (err) {
        console.error("Failed to save draft:", err);
        setSaveStatusText("Unable to save");
        setErrorMessage(err.response?.data?.error || "Error saving draft.");
      } finally {
        setIsSaving(false);
      }
    },
    [id, isLockedForReview, title, categoryId, summary, contentHTML, sources, coverMedia]
  );

  // Debounced Autosave (1500ms debounce per Part 14)
  useEffect(() => {
    if (loading || isLockedForReview) return;

    if (isInitialLoad.current) {
      isInitialLoad.current = false;
      return;
    }

    if (autosaveTimer.current) {
      clearTimeout(autosaveTimer.current);
    }

    autosaveTimer.current = setTimeout(() => {
      saveDraft(true);
    }, 1500);

    return () => {
      if (autosaveTimer.current) {
        clearTimeout(autosaveTimer.current);
      }
    };
  }, [title, categoryId, summary, contentHTML, sources, loading, isLockedForReview, saveDraft]);

  // Handle explicit submit
  const handleSubmitArticle = async () => {
    setErrorMessage(null);
    setServerErrors([]);

    if (!title.trim()) {
      setErrorMessage("Article title is required before submission.");
      return;
    }

    if (!categoryId) {
      setErrorMessage("Controlled category selection is required before submission.");
      return;
    }

    if (sources.length < 2) {
      setErrorMessage("At least two verified sources are required before submitting.");
      return;
    }

    if (coverMedia && !coverMedia.isDecorative && !coverMedia.altText?.trim()) {
      setErrorMessage("Cover image requires descriptive alt text for accessibility before submission.");
      return;
    }

    try {
      setIsSubmitting(true);

      // Save latest state first
      await updateArticle(id, {
        title: title.trim(),
        categoryId,
        summary: summary.trim(),
        contentHTML,
        sources,
        coverMediaId: coverMedia ? coverMedia._id : null
      });

      // Submit into editorial review boundary
      const res = await submitArticle(id);
      setSubmittedArticle(res.article);
      setStatus("SUBMITTED");
      setIsLockedForReview(true);
    } catch (err) {
      console.error("Submission failed:", err);
      const data = err.response?.data;
      if (data?.errors) {
        setServerErrors(data.errors);
        setErrorMessage("Submission rejected. Please review the checklist requirements.");
      } else {
        setErrorMessage(data?.error || err.message || "Submission failed.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Option B: Unlock submitted article to DRAFT
  const handleUnlockToDraft = async () => {
    setIsLockedForReview(false);
    setStatus("DRAFT");
    setSaveStatusText("Draft unlocked");
    setFlashMessage("Article returned to Draft. Remember to submit it again when your edits are finished.");
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-slate-400 text-sm">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-600 mx-auto mb-3"></div>
        Loading article draft...
      </div>
    );
  }

  // Post-submission success screen
  if (submittedArticle) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 text-center space-y-6">
        <div className="w-16 h-16 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto text-2xl shadow-xs">
          <FaCheckCircle />
        </div>

        <div>
          <h1 className="text-2xl font-bold font-editorial text-slate-900">
            Article Submitted for Review
          </h1>
          <p className="text-sm text-slate-600 mt-2 max-w-lg mx-auto leading-relaxed">
            Your article <strong className="text-slate-800 font-semibold">"{title}"</strong> is waiting for the next review stage.
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 bg-white text-left space-y-3 shadow-2xs">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Next Steps in Workflow
          </h2>
          <ul className="text-xs text-slate-600 space-y-2">
            <li className="flex items-start gap-2">
              <span className="text-blue-600 font-bold">•</span>
              <span><strong>Source and editorial checks</strong> will run before publication in Phase 4.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-600 font-bold">•</span>
              <span>Your article is currently queued in <span className="font-semibold text-slate-800">Submitted</span> state.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-600 font-bold">•</span>
              <span>If you need to edit this submission, you can return it to Draft at any time.</span>
            </li>
          </ul>
        </div>

        <div className="pt-2 flex justify-center gap-3">
          <Link
            to="/workspace/articles"
            className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs"
          >
            Back to My Articles
          </Link>
          <button
            type="button"
            onClick={() => setSubmittedArticle(null)}
            className="px-5 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
          >
            View Article Status
          </button>
        </div>
      </div>
    );
  }

  const isOrgArticle = article?.publicBylineType === "organization" && Boolean(article?.organizationId);
  const publishingAs = isOrgArticle
    ? { name: article.organizationId?.name || "Organization", isOrg: true }
    : { name: article?.contributorId?.name || "Personal Contributor", isOrg: false };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Top Header: Navigation, Status Badge & Revision */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <Link
            to="/workspace/articles"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition"
          >
            <FaArrowLeft className="text-[10px]" />
            <span>Articles</span>
          </Link>

          <span className="text-slate-300" aria-hidden="true">/</span>

          <ArticleStatusBadge status={status} size="sm" />

          {article?.publicBylineType === "organization" && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold">
              <FaBuilding className="text-[10px]" aria-hidden="true" />
              <span>{article.organizationId?.name || "Organization"}</span>
            </span>
          )}

          <span className="inline-flex items-center gap-1 text-xs text-slate-500 font-mono">
            <FaHistory className="text-[10px]" />
            <span>Revision #{revisionNumber}</span>
          </span>
        </div>

        {/* Save Status Text Indicator */}
        <div className="flex items-center gap-3 text-xs">
          {saveStatusText && (
            <span className="text-slate-500 font-medium px-2 py-1 bg-slate-100 rounded-md">
              {saveStatusText}
            </span>
          )}

          {!isLockedForReview && (
            <button
              type="button"
              onClick={() => saveDraft(false)}
              disabled={isSaving}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition cursor-pointer"
            >
              {isSaving ? "Saving..." : "Save Draft"}
            </button>
          )}
        </div>
      </div>

      {flashMessage && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800 flex items-center justify-between">
          <span>{flashMessage}</span>
          <button
            type="button"
            onClick={() => setFlashMessage(null)}
            className="text-blue-500 hover:text-blue-700 font-bold ml-2"
          >
            ✕
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5" role="alert">
          <FaExclamationCircle className="mt-0.5 shrink-0 text-red-600 text-sm" />
          <div>
            <span className="font-bold">{errorMessage}</span>
          </div>
        </div>
      )}

      {/* NEEDS_CHANGES Structured Feedback Banner (Part 17 & 31) */}
      {status === "NEEDS_CHANGES" && latestModeration && (
        <div className="p-5 rounded-2xl bg-orange-50 border border-orange-200 text-orange-950 space-y-3 shadow-xs">
          <div className="flex items-center gap-2">
            <FaExclamationCircle className="text-orange-600 text-base shrink-0" />
            <h3 className="text-sm font-bold">
              Changes Requested by Editorial Moderation
            </h3>
          </div>
          <p className="text-xs text-orange-900 leading-relaxed">
            The editorial desk reviewed your submission and requested adjustments before publication.
            Please review the items below, edit your article or citations, and click <strong>Save & Resubmit Article</strong> when ready.
          </p>

          {latestModeration.structuredFeedback && latestModeration.structuredFeedback.length > 0 ? (
            <div className="space-y-2 pt-1">
              {latestModeration.structuredFeedback.map((fb, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-white border border-orange-200 text-xs space-y-1 shadow-2xs">
                  {fb.section && (
                    <div className="font-semibold text-slate-800">
                      Section / Claim: <span className="font-mono text-orange-800 font-bold">{fb.section}</span>
                    </div>
                  )}
                  <div className="text-red-700 font-medium">
                    <strong>Issue:</strong> {fb.issue}
                  </div>
                  <div className="text-emerald-800">
                    <strong>Suggested Action:</strong> {fb.suggestion}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-white border border-orange-200 text-xs text-slate-700">
              {latestModeration.reason || "Please review and revise your article and supporting citations."}
            </div>
          )}
        </div>
      )}

      {/* REJECTED Banner with Recovery CTA (Part 33 & 34) */}
      {status === "REJECTED" && (
        <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-950 space-y-3 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FaExclamationCircle className="text-rose-600 text-base shrink-0" />
              <h3 className="text-sm font-bold">
                This article was not approved for publication
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                navigate("/workspace/articles/new", {
                  state: {
                    initialTitle: title,
                    initialCategoryId: categoryId,
                    initialSummary: summary,
                    initialContentHTML: contentHTML,
                    initialSources: sources
                  }
                });
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition shrink-0 cursor-pointer shadow-xs"
            >
              Create New Draft from This Article
            </button>
          </div>
          <p className="text-xs text-rose-900 leading-relaxed">
            {latestModeration?.reason || "This submission did not satisfy the regional encyclopedia reference standards. Your original research and writing are preserved above, and you can create a new revised draft anytime."}
          </p>
        </div>
      )}

      {/* In-Review / Submitted Locking Banner */}
      {isLockedForReview && status !== "REJECTED" && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-amber-200 text-amber-800 shrink-0">
              <FaLock />
            </div>
            <div>
              <h3 className="text-sm font-bold">
                {status === "AUTOMATED_CHECK"
                  ? "Automated verification in progress"
                  : status === "MODERATOR_REVIEW"
                  ? "Under active editorial evaluation"
                  : status === "PUBLISHED"
                  ? "Article is published"
                  : "Article is currently submitted for review"}
              </h3>
              <p className="text-xs text-amber-800/90 mt-0.5 max-w-xl">
                {status === "PUBLISHED"
                  ? "This article is published in the regional reference catalog."
                  : "This submission is queued in the editorial pipeline. Unlocking will return it to Draft status for further editing."}
              </p>
            </div>
          </div>

          {status !== "PUBLISHED" && (
            <button
              type="button"
              onClick={handleUnlockToDraft}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white rounded-lg text-xs font-bold transition shrink-0 cursor-pointer shadow-2xs"
            >
              <FaUnlock />
              <span>Unlock & Edit as Draft</span>
            </button>
          )}
        </div>
      )}

      {/* Editor Content Area */}
      <div className="space-y-6">
        {/* Section 1: Title, Category & Summary */}
        <section className="p-6 rounded-2xl bg-white border border-[#D8E0EA] shadow-2xs space-y-5">
          {/* Article Title (H1) */}
          <div>
            <label htmlFor="edit-article-title" className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Article Title <span className="text-red-500">*</span>
            </label>
            <input
              id="edit-article-title"
              type="text"
              value={title}
              disabled={isLockedForReview}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Baltit Fort or Shina Language Dialectology"
              className="w-full text-xl sm:text-2xl font-bold font-editorial text-slate-900 placeholder:text-slate-300 border-0 border-b border-slate-200 pb-2 focus:ring-0 focus:border-blue-600 transition outline-none disabled:bg-transparent disabled:text-slate-700"
            />
          </div>

          {/* Controlled Category Selection */}
          <CategorySelector
            categories={categories}
            selectedCategoryId={categoryId}
            onChange={(newId) => setCategoryId(newId)}
            disabled={isLockedForReview}
          />

          {/* Summary / Lead Abstract */}
          <div>
            <div className="flex items-baseline justify-between mb-1">
              <label htmlFor="edit-article-summary" className="block text-xs font-bold text-slate-700">
                Article Summary / Abstract
              </label>
              <span className="text-[11px] text-slate-400">1–3 sentences</span>
            </div>
            <textarea
              id="edit-article-summary"
              rows={2}
              value={summary}
              disabled={isLockedForReview}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Write 1–3 sentences explaining what this reference article covers."
              className="w-full p-3 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800 disabled:bg-slate-50 disabled:text-slate-600"
            />
          </div>

          {/* Cover Image UI (Part 23) */}
          <div>
            <div className="flex items-baseline justify-between mb-1.5">
              <label className="block text-xs font-bold text-slate-700">
                Article Cover Image (Optional)
              </label>
              <span className="text-[11px] text-slate-400">Featured visual / header</span>
            </div>

            {coverMedia ? (
              <div className="relative rounded-lg overflow-hidden border border-slate-300 bg-white">
                <div className="aspect-video max-h-56 w-full bg-slate-100 flex items-center justify-center overflow-hidden">
                  <img
                    src={coverMedia.variants?.large?.url || coverMedia.publicUrl}
                    alt={coverMedia.altText || coverMedia.originalFilename}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3 flex items-center justify-between text-xs">
                  <div className="min-w-0 pr-3">
                    <p className="font-semibold text-slate-800 truncate">{coverMedia.originalFilename}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      Alt: {coverMedia.isDecorative ? "Decorative (empty)" : coverMedia.altText || "(No alt text specified)"}
                    </p>
                  </div>
                  {!isLockedForReview && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setMediaPickerMode("cover")}
                        className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition"
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        onClick={() => setCoverMedia(null)}
                        className="px-2.5 py-1 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded transition"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : !isLockedForReview ? (
              <button
                type="button"
                onClick={() => setMediaPickerMode("cover")}
                className="w-full py-4 border-2 border-dashed border-slate-300 hover:border-blue-400 rounded-lg flex items-center justify-center gap-2 text-xs font-semibold text-slate-600 hover:text-blue-600 hover:bg-white transition"
              >
                <FaCamera className="text-slate-400 text-sm" />
                <span>Add Cover Image</span>
              </button>
            ) : (
              <p className="text-xs text-slate-400 italic">No cover image attached.</p>
            )}
          </div>
        </section>

        {/* Section 2: Article Body Editor */}
        <section className="p-6 rounded-2xl bg-white border border-[#D8E0EA] shadow-2xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Article Body
              </h2>
              <p className="text-xs text-slate-500">
                Structured reference documentation. Headings H2 and H3, citations, and blockquotes.
              </p>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">
              Max width: 820px
            </span>
          </div>

          <ArticleEditor
            ref={editorRef}
            content={contentHTML}
            disabled={isLockedForReview}
            onChange={(html) => setContentHTML(html)}
            onOpenMediaPicker={isLockedForReview ? null : () => setMediaPickerMode("body")}
          />
          <AiAssistantPanel editorRef={editorRef} sources={sources} disabled={isLockedForReview} />
        </section>

        {/* Section 3: Sources & Evidence Management */}
        <section className="p-6 rounded-2xl bg-white border border-[#D8E0EA] shadow-2xs">
          <SourceList
            sources={sources}
            disabled={isLockedForReview}
            onChange={(newSources) => setSources(newSources)}
          />
        </section>

        {/* Section 4: Submission Readiness & Action Panel */}
        {!isLockedForReview && (
          <section>
            <SubmissionReadiness
              title={title}
              categoryId={categoryId}
              contentHTML={contentHTML}
              sources={sources}
              status={status}
              publishingAs={publishingAs}
              onSaveDraft={() => saveDraft(false)}
              onSubmit={handleSubmitArticle}
              isSaving={isSaving}
              isSubmitting={isSubmitting}
              saveStatusText={saveStatusText}
              serverErrors={serverErrors}
            />
          </section>
        )}
      </div>

      {/* Media Picker Modal */}
      {mediaPickerMode && (
        <MediaPickerModal
          isOpen={Boolean(mediaPickerMode)}
          onClose={() => setMediaPickerMode(null)}
          onSelect={(asset) => {
            if (mediaPickerMode === "cover") {
              setCoverMedia(asset);
            } else if (mediaPickerMode === "body") {
              editorRef.current?.insertMediaAsset(asset);
            }
            setMediaPickerMode(null);
          }}
          organizationId={article?.organizationId || null}
          filterUsageType={mediaPickerMode === "cover" ? "ARTICLE_COVER" : "ARTICLE_IMAGE"}
          title={mediaPickerMode === "cover" ? "Select Article Cover Image" : "Insert Image into Article Body"}
        />
      )}
    </div>
  );
}
