// client/src/pages/public/OrganizationProfile.jsx

import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { getPublicOrganization } from "../../features/public/api/publicApi";
import ArticleCard from "../../features/public/components/ArticleCard";
import SEO from "../../components/common/SEO";
import {
  FaBuilding,
  FaShieldAlt,
  FaMapMarkerAlt,
  FaExternalLinkAlt,
  FaBookOpen,
  FaCalendarAlt,
  FaArrowLeft,
  FaInfoCircle
} from "react-icons/fa";

export default function OrganizationProfile() {
  const { slug } = useParams();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadOrg() {
      try {
        setLoading(true);
        setError(null);
        const res = await getPublicOrganization(slug);
        setData(res);
      } catch (err) {
        console.error("Failed to load organization profile:", err);
        setError(
          err.response?.status === 404
            ? "Organization profile not found."
            : "Failed to load organization profile. Please try again."
        );
      } finally {
        setLoading(false);
      }
    }

    loadOrg();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-xs text-[#667085]">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-600 mx-auto mb-3"></div>
        Loading organization profile...
      </div>
    );
  }

  if (error || !data || !data.organization) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <SEO
          title="Organization Not Found"
          description="The requested organization profile does not exist."
          noindex={true}
          robots="noindex, nofollow"
        />
        <h1 className="font-serif text-2xl font-bold text-[#152033]">
          Organization Not Found
        </h1>
        <p className="text-xs text-[#667085]">
          {error || "The requested organization profile does not exist or is currently unavailable."}
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
        >
          <FaArrowLeft className="text-[10px]" />
          <span>Return to Reference Catalog</span>
        </Link>
      </div>
    );
  }

  const { organization, articles = [], publishedCount = 0 } = data;
  const isVerified = organization.verificationStatus === "VERIFIED";
  const canonicalUrl = `https://www.8bloggen.com/organizations/${organization.slug}`;

  // JSON-LD Organization & BreadcrumbList Schema
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "name": organization.name,
        "description": organization.description || "",
        "url": organization.website || canonicalUrl,
        ...(organization.logo ? { "logo": organization.logo } : {}),
        ...(organization.location ? { "address": organization.location } : {})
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
            "name": organization.name,
            "item": canonicalUrl
          }
        ]
      }
    ]
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 pb-24">
      <SEO
        title={organization.name}
        description={organization.description || `Explore verified reference publications by ${organization.name} on 8bloggen.`}
        canonicalUrl={canonicalUrl}
        ogType="profile"
        image={organization.logo || undefined}
        jsonLd={jsonLd}
      />

      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="text-xs text-[#667085] flex items-center gap-2">
        <Link to="/" className="hover:text-blue-700 transition">
          Reference Home
        </Link>
        <span>/</span>
        <span className="text-slate-400">Organizations</span>
        <span>/</span>
        <span className="text-[#152033] font-medium truncate max-w-xs">
          {organization.name}
        </span>
      </nav>

      {/* Organization Header Dossier */}
      <header className="p-6 sm:p-8 rounded-2xl bg-white border border-[#D8E0EA] shadow-2xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-5">
            {organization.logo ? (
              <img
                src={organization.logo}
                alt={organization.name}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-[#D8E0EA] shadow-xs shrink-0"
              />
            ) : (
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 text-2xl sm:text-3xl shrink-0 shadow-xs">
                <FaBuilding />
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#152033] tracking-tight break-words">
                  {organization.name}
                </h1>

                {isVerified ? (
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs"
                    title="8bloggen has confirmed that this profile represents the named organization."
                  >
                    <FaShieldAlt className="text-[11px]" />
                    <span>Verified organization</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                    Community publication
                  </span>
                )}
              </div>

              {/* Metadata row */}
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#667085] pt-1">
                {organization.location && (
                  <span className="flex items-center gap-1.5">
                    <FaMapMarkerAlt className="text-slate-400" />
                    <span>{organization.location}</span>
                  </span>
                )}

                {organization.website && (
                  <a
                    href={organization.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-blue-700 hover:underline font-medium break-all"
                  >
                    <span className="truncate max-w-[200px] sm:max-w-xs">{organization.website.replace(/^https?:\/\//, "")}</span>
                    <FaExternalLinkAlt className="text-[10px] shrink-0" />
                  </a>
                )}

                <span className="flex items-center gap-1.5">
                  <FaCalendarAlt className="text-slate-400" />
                  <span>
                    Publishing since {new Date(organization.createdAt).getFullYear()}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Metric count */}
          <div className="sm:text-right shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
            <span className="block text-2xl sm:text-3xl font-bold text-[#152033] font-serif">
              {publishedCount}
            </span>
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#667085]">
              Published Reference{publishedCount === 1 ? "" : "s"}
            </span>
          </div>
        </div>

        {/* Description / Mission */}
        {organization.description && (
          <div className="pt-4 border-t border-slate-100 text-sm text-[#475467] leading-relaxed max-w-3xl whitespace-pre-wrap">
            {organization.description}
          </div>
        )}

        {/* Verification Policy Disclaimer per Part 2 & 27 */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
          <FaInfoCircle className="mt-0.5 text-blue-600 shrink-0 text-xs" />
          <p className="leading-relaxed">
            <strong className="font-semibold text-slate-800">Verification Statement:</strong>{" "}
            {isVerified
              ? "8bloggen has confirmed that this profile represents the claimed organization. Each published reference article independently undergoes structured source corroboration and regional editorial moderation."
              : "This organization maintains a collaborative contributor workspace on 8bloggen. All published articles are peer-reviewed and verified by editorial moderation."}
          </p>
        </div>
      </header>

      {/* Published Reference Articles Section */}
      <section className="space-y-6" aria-label="Organization published articles">
        <div className="flex items-center justify-between border-b border-[#D8E0EA] pb-3">
          <div className="flex items-center gap-2">
            <FaBookOpen className="text-blue-700" />
            <h2 className="text-base font-bold text-[#152033]">
              Published Reference Works ({publishedCount})
            </h2>
          </div>
          <span className="text-xs text-[#667085] font-mono">
            Peer-reviewed & verified
          </span>
        </div>

        {articles.length === 0 ? (
          <div className="p-12 text-center rounded-2xl bg-white border border-[#D8E0EA] shadow-2xs space-y-2">
            <FaBookOpen className="mx-auto text-2xl text-slate-300" />
            <p className="text-sm font-semibold text-slate-700">
              No published reference works yet
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              This organization has not yet released any published reference articles into the public catalog.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {articles.map((art) => (
              <ArticleCard key={art._id} article={art} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
