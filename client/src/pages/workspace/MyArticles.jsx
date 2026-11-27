import React, { useState, useEffect, useContext } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { WorkspaceContext } from "../../context/WorkspaceContext";
import { getMyArticles } from "../../features/articles/api/articleApi";
import ArticleStatusBadge from "../../features/articles/components/ArticleStatusBadge";
import Pagination from "../../components/common/Pagination";
import {
  FaPlus,
  FaSearch,
  FaFileAlt,
  FaChevronLeft,
  FaChevronRight,
  FaCalendarAlt,
  FaLayerGroup,
  FaBuilding,
  FaUser
} from "react-icons/fa";

const FILTER_TABS = [
  { key: "ALL", label: "All" },
  { key: "DRAFT", label: "Draft" },
  { key: "SUBMITTED", label: "Submitted" },
  { key: "AUTOMATED_CHECK", label: "Checking sources" },
  { key: "MODERATOR_REVIEW", label: "In review" },
  { key: "NEEDS_CHANGES", label: "Changes requested" },
  { key: "PUBLISHED", label: "Published" },
  { key: "REJECTED", label: "Not approved" }
];

export default function MyArticles() {
  const { activeWorkspace } = useContext(WorkspaceContext);
  const isOrgWorkspace = activeWorkspace?.type === "organization" && Boolean(activeWorkspace?.orgId);

  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = (searchParams.get("status") || "ALL").toUpperCase();

  const [activeTab, setActiveTab] = useState(initialStatus);
  const [articles, setArticles] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 15, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  const page = parseInt(searchParams.get("page") || "1", 10);

  useEffect(() => {
    async function fetchArticles() {
      try {
        setLoading(true);
        setError(null);

        const params = {
          page,
          pageSize: 15
        };

        if (activeTab !== "ALL") {
          params.status = activeTab;
        }

        if (isOrgWorkspace && activeWorkspace.orgId) {
          params.organizationId = activeWorkspace.orgId;
        }

        const data = await getMyArticles(params);
        setArticles(data.articles || []);
        if (data.pagination) {
          setPagination(data.pagination);
        }
      } catch (err) {
        console.error("Failed to load articles:", err);
        setError("Unable to load articles. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    fetchArticles();
  }, [activeTab, page, isOrgWorkspace, activeWorkspace?.orgId]);

  const handleTabChange = (tabKey) => {
    setActiveTab(tabKey);
    const newParams = new URLSearchParams(searchParams);
    if (tabKey === "ALL") {
      newParams.delete("status");
    } else {
      newParams.set("status", tabKey.toLowerCase());
    }
    newParams.set("page", "1");
    setSearchParams(newParams);
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > pagination.totalPages) return;
    const newParams = new URLSearchParams(searchParams);
    newParams.set("page", newPage.toString());
    setSearchParams(newParams);
  };

  // Client-side search filtering by title or category
  const filteredArticles = articles.filter((art) => {
    const title = art.currentRevisionId?.title || art.slug || "";
    const category = art.categoryId?.name || "";
    const term = searchTerm.toLowerCase();
    return title.toLowerCase().includes(term) || category.toLowerCase().includes(term);
  });

  return (
    <div className="space-y-6">
      {/* Header and New Article CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-editorial text-slate-900 flex items-center gap-2">
            {isOrgWorkspace ? (
              <>
                <FaBuilding className="text-blue-600 text-xl shrink-0" aria-hidden="true" />
                <span>{activeWorkspace.orgName} Articles</span>
              </>
            ) : (
              <span>My Articles</span>
            )}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isOrgWorkspace
              ? `Editorial drafts and reference submissions published under ${activeWorkspace.orgName}.`
              : "Manage your draft submissions, track editorial status, and document regional reference topics."}
          </p>
        </div>

        <Link
          to="/workspace/articles/new"
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
        >
          <FaPlus />
          <span>New Article Draft</span>
        </Link>
      </div>

      {/* Tabs and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-3">
        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Article status filter tabs">
          {FILTER_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabChange(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  isActive
                    ? "bg-slate-900 text-white shadow-2xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Quick Search */}
        <div className="relative w-full sm:w-64">
          <input
            type="text"
            placeholder="Search by title or category..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <FaSearch className="absolute left-2.5 top-2.5 text-slate-400 text-xs" aria-hidden="true" />
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Articles Table / Cards */}
      <div className="bg-white rounded-xl border border-[#D8E0EA] shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            Loading articles...
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
              <FaFileAlt />
            </div>
            <h3 className="text-sm font-bold text-slate-800">No articles found</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {searchTerm
                ? "No articles matched your search query. Try clearing the search term."
                : "No articles in this status. Create a new article to begin drafting."}
            </p>
            <Link
              to="/workspace/articles/new"
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition"
            >
              <FaPlus /> Start First Draft
            </Link>
          </div>
        ) : (
          <div>
            {/* Mobile Cards View (< md) */}
            <div className="block md:hidden divide-y divide-slate-100">
              {filteredArticles.map((art) => {
                const title = art.currentRevisionId?.title || art.slug || "Untitled Draft";
                const categoryName = art.categoryId?.name || "Unassigned";
                const revisionNum = art.currentRevisionId?.revisionNumber || 1;
                const sourceCount = art.currentRevisionId?.sources?.length || 0;
                const isDraft = art.status === "DRAFT";
                const isSubmitted = art.status === "SUBMITTED";

                return (
                  <div key={art._id} className="p-4 space-y-3 hover:bg-slate-50/70 transition">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/workspace/articles/${art._id}/edit`}
                        className="font-semibold text-slate-900 text-sm hover:text-blue-600 line-clamp-2"
                      >
                        {title}
                      </Link>
                      <ArticleStatusBadge status={art.status} size="sm" />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-medium text-slate-700">
                        {categoryName}
                      </span>
                      <span>Rev #{revisionNum}</span>
                      <span>&bull;</span>
                      <span
                        className={`font-semibold ${
                          sourceCount >= 2 ? "text-emerald-700" : "text-amber-700"
                        }`}
                      >
                        {sourceCount} {sourceCount === 1 ? "source" : "sources"}
                      </span>
                      {art.updatedAt && (
                        <>
                          <span>&bull;</span>
                          <span>Updated {new Date(art.updatedAt).toLocaleDateString()}</span>
                        </>
                      )}
                    </div>

                    <div className="pt-1 flex items-center justify-end">
                      <Link
                        to={`/workspace/articles/${art._id}/edit`}
                        className={`inline-block px-3 py-1.5 rounded-lg text-xs font-semibold transition text-center min-h-[36px] flex items-center justify-center ${
                          isDraft
                            ? "bg-blue-600 text-white hover:bg-blue-700"
                            : isSubmitted
                            ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        {isDraft ? "Continue writing" : isSubmitted ? "View / Unlock" : "View status"}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-4">Article Title</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Revision</th>
                    <th className="py-3 px-4">Sources</th>
                    <th className="py-3 px-4">Last Updated</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredArticles.map((art) => {
                    const title = art.currentRevisionId?.title || art.slug || "Untitled Draft";
                    const categoryName = art.categoryId?.name || "Unassigned";
                    const revisionNum = art.currentRevisionId?.revisionNumber || 1;
                    const sourceCount = art.currentRevisionId?.sources?.length || 0;
                    const isDraft = art.status === "DRAFT";
                    const isSubmitted = art.status === "SUBMITTED";

                    return (
                      <tr key={art._id} className="hover:bg-slate-50/70 transition">
                        <td className="py-3.5 px-4 font-semibold text-slate-900 max-w-xs">
                          <Link
                            to={`/workspace/articles/${art._id}/edit`}
                            className="hover:text-blue-600 line-clamp-1"
                          >
                            {title}
                          </Link>
                        </td>

                        <td className="py-3.5 px-4 text-slate-600">
                          <span className="inline-block px-2 py-0.5 rounded bg-slate-100 font-medium">
                            {categoryName}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <ArticleStatusBadge status={art.status} size="sm" />
                        </td>

                        <td className="py-3.5 px-4 text-slate-600">
                          <span className="font-mono text-slate-700">#{revisionNum}</span>
                        </td>

                        <td className="py-3.5 px-4 text-slate-600">
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              sourceCount >= 2 ? "text-emerald-700" : "text-amber-700"
                            }`}
                          >
                            {sourceCount} {sourceCount === 1 ? "source" : "sources"}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                          {art.updatedAt ? new Date(art.updatedAt).toLocaleDateString() : "—"}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <Link
                            to={`/workspace/articles/${art._id}/edit`}
                            className={`inline-block px-3 py-1 rounded-lg text-xs font-semibold transition ${
                              isDraft
                                ? "bg-blue-600 text-white hover:bg-blue-700"
                                : isSubmitted
                                ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
                                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                            }`}
                          >
                            {isDraft ? "Continue writing" : isSubmitted ? "View / Unlock" : "View status"}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pagination Bar */}
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          itemLabel="articles"
          onPageChange={handlePageChange}
        />
      </div>
    </div>
  );
}
