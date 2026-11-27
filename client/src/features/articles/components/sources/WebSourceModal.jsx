// client/src/features/articles/components/sources/WebSourceModal.jsx

import React, { useState, useEffect } from "react";
import { FaGlobe, FaTimes } from "react-icons/fa";

export default function WebSourceModal({
  isOpen,
  onClose,
  onSave,
  initialData = null,
  existingSources = []
}) {
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [publisher, setPublisher] = useState("");
  const [author, setAuthor] = useState("");
  const [publicationDate, setPublicationDate] = useState("");
  const [accessedDate, setAccessedDate] = useState("");
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title || "");
      setUrl(initialData.url || "");
      setPublisher(initialData.publisher || "");
      setAuthor(initialData.author || "");
      setPublicationDate(initialData.publicationDate || "");
      setAccessedDate(initialData.accessedDate || "");
    } else {
      setTitle("");
      setUrl("");
      setPublisher("");
      setAuthor("");
      setPublicationDate("");
      setAccessedDate(new Date().toISOString().split("T")[0]);
    }
    setErrors({});
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const validate = () => {
    const errs = {};
    if (!title.trim()) {
      errs.title = "Source title or document name is required.";
    }

    if (!url.trim()) {
      errs.url = "Source URL is required.";
    } else {
      let parsed;
      try {
        parsed = new URL(url.trim());
        if (!["http:", "https:"].includes(parsed.protocol)) {
          errs.url = "URL must begin with http:// or https://";
        }
      } catch {
        errs.url = "Please enter a valid web URL.";
      }

      if (parsed) {
        // Check for duplicate URL among existing sources (excluding current if editing)
        const normalized = `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}${parsed.search}`.toLowerCase();
        const isDuplicate = existingSources.some((s) => {
          if (initialData && s.sourceId === initialData.sourceId) return false;
          if (s.type === "web" && s.url) {
            try {
              const other = new URL(s.url.trim());
              const otherNorm = `${other.origin}${other.pathname.replace(/\/+$/, "")}${other.search}`.toLowerCase();
              return otherNorm === normalized;
            } catch {
              return false;
            }
          }
          return false;
        });

        if (isDuplicate) {
          errs.url = "This source URL is already attached to this article.";
        }
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    onSave({
      sourceId: initialData?.sourceId || `src-web-${Date.now()}`,
      type: "web",
      title: title.trim(),
      url: url.trim(),
      publisher: publisher.trim(),
      author: author.trim(),
      publicationDate: publicationDate || null,
      accessedDate: accessedDate || new Date().toISOString().split("T")[0]
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-2xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="web-source-modal-title"
    >
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-100 text-blue-700" aria-hidden="true">
              <FaGlobe />
            </div>
            <div>
              <h3 id="web-source-modal-title" className="text-base font-bold text-slate-900">
                {initialData ? "Edit Web Source" : "Add Web Source"}
              </h3>
              <p className="text-xs text-slate-500">
                Online archives, institutional repositories, government gazettes, or research papers.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-200 cursor-pointer"
            aria-label="Close dialog"
          >
            <FaTimes />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="web-source-title">
              Source Title / Publication Name <span className="text-red-500">*</span>
            </label>
            <input
              id="web-source-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Baltit Fort Conservation Project Report"
              className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.title ? "border-red-400 bg-red-50/30" : "border-slate-300"
              }`}
              autoFocus
            />
            {errors.title && (
              <p className="text-xs text-red-600 mt-1" role="alert">
                {errors.title}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="web-source-url">
              URL Address <span className="text-red-500">*</span>
            </label>
            <input
              id="web-source-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://akdn.org/baltit-conservation"
              className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.url ? "border-red-400 bg-red-50/30" : "border-slate-300"
              }`}
            />
            {errors.url && (
              <p className="text-xs text-red-600 mt-1" role="alert">
                {errors.url}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="web-source-publisher">
                Publisher / Organization
              </label>
              <input
                id="web-source-publisher"
                type="text"
                value={publisher}
                onChange={(e) => setPublisher(e.target.value)}
                placeholder="e.g. Aga Khan Cultural Service"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="web-source-author">
                Author / Researcher
              </label>
              <input
                id="web-source-author"
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="e.g. Dr. Richard Hughes"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="web-source-pubdate">
                Publication Date
              </label>
              <input
                id="web-source-pubdate"
                type="date"
                value={publicationDate}
                onChange={(e) => setPublicationDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="web-source-accessdate">
                Accessed Date
              </label>
              <input
                id="web-source-accessdate"
                type="date"
                value={accessedDate}
                onChange={(e) => setAccessedDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition shadow-xs"
            >
              {initialData ? "Update Source" : "Save Web Source"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
