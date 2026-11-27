import React, { useEffect, useState, useContext } from "react";
import { Link } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import { WorkspaceContext } from "../../context/WorkspaceContext";
import { getMyArticles } from "../../features/articles/api/articleApi";
import ArticleStatusBadge from "../../features/articles/components/ArticleStatusBadge";
import {
  FaPen,
  FaFileAlt,
  FaPaperPlane,
  FaExclamationCircle,
  FaCheckCircle,
  FaPlus,
  FaBook,
  FaArrowRight,
  FaBuilding,
  FaUsers,
  FaCheckDouble,
  FaShieldAlt
} from "react-icons/fa";

export default function WorkspaceOverview() {
  const { user } = useContext(AuthContext);
  const { activeWorkspace, organizations } = useContext(WorkspaceContext);
  const isOrgWorkspace = activeWorkspace?.type === "organization" && Boolean(activeWorkspace?.orgId);
  const currentOrg = isOrgWorkspace
    ? organizations.find((o) => (o._id || o.id) === activeWorkspace.orgId)
    : null;

  const [loading, setLoading] = useState(true);
  const [articles, setArticles] = useState([]);
  const [counts, setCounts] = useState({
    DRAFT: 0,
    SUBMITTED: 0,
    NEEDS_CHANGES: 0,
    PUBLISHED: 0
  });
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadOverview() {
      try {
        setLoading(true);
        const params = { page: 1, pageSize: 5 };
        if (isOrgWorkspace && activeWorkspace.orgId) {
          params.organizationId = activeWorkspace.orgId;
        }
        const data = await getMyArticles(params);
        setArticles(data.articles || []);
        if (data.counts) {
          setCounts(data.counts);
        }
      } catch (err) {
        console.error("Failed to load articles:", err);
        setError("Unable to load overview data. Please try again.");
      } finally {
        setLoading(false);
      }
    }
    loadOverview();
  }, [isOrgWorkspace, activeWorkspace?.orgId]);

  const metricCards = [
    {
      title: "Drafts",
      count: counts.DRAFT,
      description: "In progress, private to you",
      icon: <FaFileAlt className="text-slate-600" />,
      color: "border-slate-200 bg-white text-slate-900",
      statusFilter: "draft"
    },
    {
      title: "Submitted",
      count: counts.SUBMITTED,
      description: "Awaiting editorial check",
      icon: <FaPaperPlane className="text-amber-600" />,
      color: "border-amber-200 bg-amber-50/40 text-amber-900",
      statusFilter: "submitted"
    },
    {
      title: "Needs Attention",
      count: counts.NEEDS_CHANGES,
      description: "Editorial feedback pending",
      icon: <FaExclamationCircle className="text-orange-600" />,
      color: "border-orange-200 bg-orange-50/40 text-orange-900",
      statusFilter: "needs_changes"
    },
    {
      title: "Published",
      count: counts.PUBLISHED,
      description: "Live in regional reference catalog",
      icon: <FaCheckCircle className="text-emerald-600" />,
      color: "border-emerald-200 bg-emerald-50/40 text-emerald-900",
      statusFilter: "published"
    }
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-white border border-[#D8E0EA] shadow-2xs">
        <div>
          {isOrgWorkspace ? (
            <>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                  {activeWorkspace.role || "Member"}
                </span>
                {currentOrg?.verificationStatus === "VERIFIED" && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 flex items-center gap-1">
                    <FaShieldAlt className="text-[10px]" /> Verified Organization
                  </span>
                )}
                {currentOrg?.verificationStatus === "PENDING" && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                    Verification Pending
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-bold font-editorial text-slate-900 flex items-center gap-2">
                <FaBuilding className="text-blue-600 shrink-0 text-xl" />
                <span>{activeWorkspace.orgName} Workspace</span>
              </h1>
              <p className="text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
                Institutional editorial desk for collaborative drafting, source checking, and publishing under the {activeWorkspace.orgName} byline.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-bold font-editorial text-slate-900">
                Welcome, {user?.name || "Contributor"}
              </h1>
              <p className="text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
                Documenting the history, geography, languages, culture, and culinary traditions of Gilgit-Baltistan with verifiable evidence.
              </p>
            </>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {isOrgWorkspace && (
            <Link
              to="/workspace/team"
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition shrink-0 cursor-pointer"
            >
              <FaUsers />
              <span>Team</span>
            </Link>
          )}
          <Link
            to="/workspace/articles/new"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs shrink-0 cursor-pointer"
          >
            <FaPlus />
            <span>New Article</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Operational Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metricCards.map((card) => (
          <Link
            key={card.title}
            to={`/workspace/articles?status=${card.statusFilter}`}
            className={`p-5 rounded-xl border transition-all hover:shadow-xs hover:border-blue-400 block ${card.color}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {card.title}
              </span>
              <div className="p-2 rounded-lg bg-white shadow-2xs" aria-hidden="true">
                {card.icon}
              </div>
            </div>
            <div className="mt-3 text-3xl font-extrabold tracking-tight">
              {loading ? "—" : card.count}
            </div>
            <div className="mt-1 text-xs text-slate-500">{card.description}</div>
          </Link>
        ))}
      </div>

      {/* Two Column Layout: Recent Articles & Editorial Guidance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Recent Drafts */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Recent Articles & Drafts
            </h2>
            <Link
              to="/workspace/articles"
              className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1"
            >
              <span>View all</span>
              <FaArrowRight className="text-[10px]" />
            </Link>
          </div>

          <div className="bg-white rounded-xl border border-[#D8E0EA] shadow-2xs divide-y divide-slate-100 overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-slate-400 text-sm">
                Loading articles...
              </div>
            ) : articles.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                  <FaBook />
                </div>
                <p className="text-sm font-semibold text-slate-700">No articles drafted yet</p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Begin by contributing an article on a regional historical event, valley, language, or tradition.
                </p>
                <Link
                  to="/workspace/articles/new"
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition"
                >
                  <FaPlus /> Start First Draft
                </Link>
              </div>
            ) : (
              articles.map((art) => {
                const title = art.currentRevisionId?.title || art.slug || "Untitled Draft";
                const categoryName = art.categoryId?.name || "General";
                const sourceCount = art.currentRevisionId?.sources?.length || 0;
                const isDraft = art.status === "DRAFT";

                return (
                  <div
                    key={art._id}
                    className="p-4 hover:bg-slate-50 transition flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                          {categoryName}
                        </span>
                        <ArticleStatusBadge status={art.status} size="sm" />
                      </div>

                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        {title}
                      </h3>

                      <p className="text-xs text-slate-500 mt-0.5">
                        {sourceCount} {sourceCount === 1 ? "source" : "sources"} • Updated{" "}
                        {art.updatedAt ? new Date(art.updatedAt).toLocaleDateString() : "recently"}
                      </p>
                    </div>

                    <Link
                      to={`/workspace/articles/${art._id}/edit`}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition ${
                        isDraft
                          ? "bg-blue-600 text-white hover:bg-blue-700 shadow-2xs"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {isDraft ? "Continue writing" : "View status"}
                    </Link>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Editorial Standards Guide */}
        <div className="space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            Editorial Guidelines
          </h2>

          <div className="p-5 rounded-xl border border-slate-200 bg-white shadow-2xs space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <FaBook className="text-blue-600" />
              <span>Reference Standards</span>
            </div>

            <ul className="text-xs text-slate-600 space-y-2.5">
              <li className="flex items-start gap-2">
                <span className="font-bold text-blue-600">•</span>
                <span>
                  <strong>Controlled Taxonomy:</strong> Each article must map cleanly to one of the 6 Gilgit-Baltistan categories.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-blue-600">•</span>
                <span>
                  <strong>Two Source Minimum:</strong> To submit, provide at least two verifiable citations (web records, historical books, or oral/local testimonies).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-blue-600">•</span>
                <span>
                  <strong>Oral Testimonies:</strong> Local custodian and elder accounts are welcomed and will undergo human review.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-blue-600">•</span>
                <span>
                  <strong>Neutral Reference Tone:</strong> Write in encyclopedic style. Avoid marketing or unverified promotional language.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
