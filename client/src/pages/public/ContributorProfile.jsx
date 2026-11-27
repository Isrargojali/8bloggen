// client/src/pages/public/ContributorProfile.jsx

import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { getPublicContributor } from "../../features/public/api/publicApi";
import ArticleCard from "../../features/public/components/ArticleCard";
import SEO from "../../components/common/SEO";
import { FaUserCircle, FaMapMarkerAlt, FaCalendarAlt, FaBookOpen } from "react-icons/fa";

export default function ContributorProfile() {
  const { id } = useParams();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadProfile() {
      try {
        setLoading(true);
        setError(null);
        const res = await getPublicContributor(id);
        setData(res);
      } catch (err) {
        console.error("Failed to load contributor profile:", err);
        setError(
          err.response?.status === 404
            ? "Contributor profile not found."
            : "Failed to load contributor profile."
        );
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-xs text-[#667085]">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-600 mx-auto mb-3"></div>
        Loading contributor profile...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <SEO
          title="Contributor Not Found"
          description="The requested contributor profile does not exist."
          noindex={true}
          robots="noindex, nofollow"
        />
        <h1 className="font-serif text-2xl font-bold text-[#152033]">
          Profile Not Found
        </h1>
        <p className="text-xs text-[#667085]">
          {error || "The requested contributor profile does not exist."}
        </p>
        <Link to="/" className="inline-block text-xs font-semibold text-blue-700 hover:underline">
          Return to Reference Catalog &rarr;
        </Link>
      </div>
    );
  }

  const { contributor, publishedCount, articles = [] } = data;
  const joinedDateFormatted = contributor.joinedDate
    ? new Date(contributor.joinedDate).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long"
      })
    : null;

  const canonicalUrl = `https://www.8bloggen.com/contributors/${contributor.slug || contributor._id}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "name": contributor.name,
        "description": contributor.bio || "",
        "url": canonicalUrl,
        ...(contributor.avatar ? { "image": contributor.avatar } : {}),
        ...(contributor.location ? { "homeLocation": contributor.location } : {})
      },
      {
        "@type": "BreadcrumbList",
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "Reference Home",
            "item": "https://www.8bloggen.com/"
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": contributor.name,
            "item": canonicalUrl
          }
        ]
      }
    ]
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10 pb-20">
      <SEO
        title={contributor.name}
        description={contributor.bio || `Explore reference articles documented by ${contributor.name} on 8bloggen.`}
        canonicalUrl={canonicalUrl}
        ogType="profile"
        image={contributor.avatar || undefined}
        jsonLd={jsonLd}
      />

      {/* Contributor Hero Card */}
      <header className="p-5 sm:p-8 rounded-2xl sm:rounded-3xl bg-white border border-[#D8E0EA] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-6">
          {contributor.avatar ? (
            <img
              src={contributor.avatar}
              alt={contributor.name}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-slate-200 shrink-0"
            />
          ) : (
            <FaUserCircle className="text-slate-300 text-5xl sm:text-6xl shrink-0" />
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="text-[10px] font-mono uppercase tracking-widest text-blue-700 font-bold">
                REFERENCE CONTRIBUTOR
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                Established Contributor
              </span>
            </div>

            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#152033] break-words">
              {contributor.name}
            </h1>

            {contributor.bio && (
              <p className="text-sm text-[#667085] max-w-xl leading-relaxed">
                {contributor.bio}
              </p>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-[#667085]">
              {contributor.location && (
                <span className="flex items-center gap-1.5">
                  <FaMapMarkerAlt className="text-slate-400 text-xs" />
                  <span>{contributor.location}</span>
                </span>
              )}
              {joinedDateFormatted && (
                <span className="flex items-center gap-1.5">
                  <FaCalendarAlt className="text-slate-400 text-xs" />
                  <span>Contributing since {joinedDateFormatted}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Counter Widget */}
        <div className="w-full md:w-auto p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center shrink-0 min-w-[140px]">
          <span className="font-serif text-3xl font-bold text-[#152033] block">
            {publishedCount}
          </span>
          <span className="text-[11px] font-mono uppercase text-[#667085] tracking-wider block">
            Published Reference{publishedCount === 1 ? "" : "s"}
          </span>
        </div>
      </header>

      {/* Published Articles List */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#D8E0EA]">
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#152033]">
            Documented References ({articles.length})
          </h2>
          <span className="text-xs text-[#667085] font-mono">
            Peer Reviewed & Verified
          </span>
        </div>

        {articles.length === 0 ? (
          <div className="p-12 rounded-2xl bg-white border border-[#D8E0EA] text-center space-y-3">
            <FaBookOpen className="mx-auto text-2xl text-slate-300" />
            <p className="text-xs text-[#667085]">
              No published articles documented by this contributor yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {articles.map((art) => (
              <ArticleCard
                key={art._id}
                article={{
                  ...art,
                  contributor: {
                    _id: contributor._id,
                    name: contributor.name,
                    avatar: contributor.avatar
                  }
                }}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
