// client/src/pages/public/ArticleReader.jsx

import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { getPublicArticleBySlug } from "../../features/public/api/publicApi";
import ArticleCard from "../../features/public/components/ArticleCard";
import SEO from "../../components/common/SEO";
import AdSlot from "../../components/common/AdSlot";
import { sanitizeRichHtml } from "../../utils/sanitizeHtml";
import { resolveImageUrl } from "../../utils/imageUrl";
import {
  FaCheckCircle,
  FaUserCircle,
  FaExternalLinkAlt,
  FaMicrophone,
  FaClock,
  FaArrowLeft,
  FaBuilding,
  FaShieldAlt
} from "react-icons/fa";

export default function ArticleReader() {
  const { slug } = useParams();

  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadArticle() {
      try {
        setLoading(true);
        setError(null);
        const data = await getPublicArticleBySlug(slug);
        setArticle(data);
      } catch (err) {
        console.error("Failed to load reference article:", err);
        setError(
          err.response?.status === 404
            ? "Reference article not found or not yet approved for publication."
            : "Failed to load reference article. Please try again."
        );
      } finally {
        setLoading(false);
      }
    }

    loadArticle();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center text-xs text-[#667085]">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-600 mx-auto mb-3"></div>
        Loading reference documentation...
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <SEO
          title="Article Not Found"
          description="The requested reference article does not exist or has not been published."
          noindex={true}
          robots="noindex, nofollow"
        />
        <h1 className="font-serif text-2xl font-bold text-[#152033]">
          Article Not Found
        </h1>
        <p className="text-xs text-[#667085] leading-relaxed">
          {error || "The requested reference article does not exist or has not been published."}
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-blue-700 font-bold hover:underline"
          >
            <FaArrowLeft className="text-[10px]" />
            <span>Return to Reference Catalog</span>
          </Link>
        </div>
      </div>
    );
  }

  const { revision, category, contributor, organization, related = [] } = article;
  const canonicalUrl = `https://www.8bloggen.com/articles/${article.slug}`;
  const isOrgByline = article.publicBylineType === "organization" && organization;
  const authorName = isOrgByline ? organization.name : (contributor?.name || "Editorial Contributor");
  const authorId = contributor?._id || "";
  const sources = revision.sources || [];

  const publishedDateFormatted = new Date(article.publishedAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });

  const updatedDateFormatted = article.lastPublicUpdateAt
    ? new Date(article.lastPublicUpdateAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric"
      })
    : null;

  // JSON-LD Author Schema (Person vs Organization based on public byline)
  const authorSchema = isOrgByline
    ? {
        "@type": "Organization",
        "name": organization.name,
        "url": `https://www.8bloggen.com/organizations/${organization.slug}`
      }
    : {
        "@type": "Person",
        "name": authorName,
        ...(contributor ? { "url": `https://www.8bloggen.com/contributors/${contributor.slug || contributor._id}` } : {})
      };

  // JSON-LD Article & BreadcrumbList Schema
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "headline": revision.title,
        "description": article.seo?.metaDescription || revision.summary || "",
        "datePublished": article.publishedAt,
        "dateModified": article.lastPublicUpdateAt || article.publishedAt,
        "author": authorSchema,
        "publisher": {
          "@type": "Organization",
          "name": "8bloggen",
          "url": "https://www.8bloggen.com",
          "logo": {
            "@type": "ImageObject",
            "url": "https://www.8bloggen.com/assets/logo.png"
          }
        },
        "mainEntityOfPage": {
          "@type": "WebPage",
          "@id": canonicalUrl
        },
        ...(article.coverImage?.url ? { "image": resolveImageUrl(article.coverImage.url) } : {})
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
            "name": category?.name || "Reference",
            "item": `https://www.8bloggen.com/category/${category?.slug || "places"}`
          },
          {
            "@type": "ListItem",
            "position": 3,
            "name": revision.title,
            "item": canonicalUrl
          }
        ]
      }
    ]
  };

  const coverImageUrl = article.coverImage
    ? resolveImageUrl(article.coverImage.variants?.large?.url || article.coverImage.url)
    : null;
  const ogImageUrl = article.coverImage
    ? resolveImageUrl(article.coverImage.variants?.og?.url || article.coverImage.url)
    : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12 pb-24">
      <SEO
        title={revision.title}
        description={article.seo?.metaDescription || revision.summary}
        canonicalUrl={canonicalUrl}
        ogType="article"
        image={ogImageUrl}
        imageAlt={article.coverImage?.altText || revision.title}
        publishedTime={article.publishedAt}
        modifiedTime={article.lastPublicUpdateAt || article.publishedAt}
        author={authorName}
        jsonLd={jsonLd}
      />

      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="text-xs text-[#667085] flex flex-wrap items-center gap-2 max-w-3xl mx-auto">
        <Link to="/" className="hover:text-blue-700 transition">
          Reference Home
        </Link>
        <span>/</span>
        <Link to={`/category/${category?.slug || "places"}`} className="hover:text-blue-700 transition">
          {category?.name || "Reference"}
        </Link>
        <span>/</span>
        <span className="text-[#152033] font-medium truncate max-w-[180px] sm:max-w-xs">
          {revision.title}
        </span>
      </nav>

      {/* Main Semantic Article Container (680–760px centered reading width) */}
      <article className="max-w-3xl mx-auto space-y-8">
        {/* Article Header */}
        <header className="space-y-4 border-b border-[#D8E0EA] pb-6">
          {/* Category Eyebrow & Verification Badges */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to={`/category/${category?.slug || "places"}`}
              className="text-xs font-mono uppercase tracking-widest font-bold text-blue-700 hover:underline"
            >
              {category?.name || "General Reference"}
            </Link>

            <div className="flex items-center gap-2 flex-wrap">
              {article.hasOralSources && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-900 border border-amber-200">
                  <FaMicrophone className="text-[10px]" />
                  <span>Includes Oral Source</span>
                </span>
              )}

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-900 border border-emerald-200">
                <FaCheckCircle className="text-emerald-600 text-xs" />
                <span>Sources verified</span>
              </span>
            </div>
          </div>

          {/* Single H1 Title */}
          <h1 className="font-serif text-2xl sm:text-4xl lg:text-5xl font-bold text-[#152033] tracking-tight leading-tight [text-wrap:balance] break-words">
            {revision.title}
          </h1>

          {/* Dek / Summary */}
          {revision.summary && (
            <p className="text-base sm:text-lg text-[#667085] leading-relaxed font-sans font-normal pt-1">
              {revision.summary}
            </p>
          )}

          {/* Byline and Dates */}
          <div className="pt-3 flex flex-wrap items-center justify-between gap-4 text-xs text-[#667085]">
            {article.byline?.type === "organization" && (article.organization || article.byline?.slug) ? (
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 shrink-0">
                  <FaBuilding className="text-sm" aria-hidden="true" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-slate-500 text-[10px] uppercase font-mono">Published by</span>
                    <Link
                      to={`/organizations/${article.organization?.slug || article.byline.slug}`}
                      className="font-bold text-[#152033] hover:text-blue-700 hover:underline"
                    >
                      {article.organization?.name || article.byline.name}
                    </Link>
                    {(article.byline.isVerifiedOrg || article.organization?.verificationStatus === "VERIFIED") && (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200"
                        title="8bloggen has confirmed that this profile represents the named organization."
                      >
                        <FaShieldAlt className="text-[9px]" />
                        <span>Verified organization</span>
                      </span>
                    )}
                  </div>
                  {/* Subtle secondary contributor attribution per Part 28 */}
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Written by{" "}
                    {authorId ? (
                      <Link
                        to={`/contributors/${authorId}`}
                        className="font-medium text-slate-700 hover:text-blue-700 hover:underline"
                      >
                        {authorName}
                      </Link>
                    ) : (
                      <span className="font-medium text-slate-700">{authorName}</span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                {contributor?.avatar ? (
                  <img
                    src={contributor.avatar}
                    alt={authorName}
                    className="w-7 h-7 rounded-full object-cover border border-slate-200"
                  />
                ) : (
                  <FaUserCircle className="text-slate-400 text-xl" />
                )}
                <div>
                  <span className="block text-slate-500 text-[10px] uppercase font-mono">Documented by</span>
                  {authorId ? (
                    <Link
                      to={`/contributors/${authorId}`}
                      className="font-bold text-[#152033] hover:text-blue-700 hover:underline"
                    >
                      {authorName}
                    </Link>
                  ) : (
                    <span className="font-bold text-[#152033]">{authorName}</span>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center gap-3 font-mono text-[11px] text-slate-500">
              <span title={`Published on ${article.publishedAt}`}>Published {publishedDateFormatted}</span>
              {updatedDateFormatted && updatedDateFormatted !== publishedDateFormatted && (
                <>
                  <span>&bull;</span>
                  <span title={`Last revised on ${article.lastPublicUpdateAt}`}>
                    Updated {updatedDateFormatted}
                  </span>
                </>
              )}
              <span>&bull;</span>
              <span>Rev #{revision.revisionNumber}</span>
            </div>
          </div>
        </header>

        {/* Article Cover Image (Part 23 & 47) */}
        {coverImageUrl && (
          <figure className="my-6 rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 shadow-2xs">
            <div className="w-full max-h-[500px] overflow-hidden bg-slate-100 flex items-center justify-center">
              <img
                src={coverImageUrl}
                alt={article.coverImage.altText || ""}
                loading="eager"
                width={article.coverImage.width || undefined}
                height={article.coverImage.height || undefined}
                className="w-full h-auto max-h-[500px] object-cover"
              />
            </div>
            {(article.coverImage.caption || article.coverImage.credit) && (
              <figcaption className="p-3.5 text-xs text-slate-600 bg-white border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                {article.coverImage.caption && (
                  <span className="font-serif italic text-slate-700">{article.coverImage.caption}</span>
                )}
                {article.coverImage.credit && (
                  <span className="text-[11px] text-slate-500 font-mono sm:text-right shrink-0">
                    Photo: {article.coverImage.credit}
                    {article.coverImage.rights?.licenseType && article.coverImage.rights.licenseType !== "UNKNOWN"
                      ? ` / ${article.coverImage.rights.licenseType.replace(/_/g, " ")}`
                      : ""}
                  </span>
                )}
              </figcaption>
            )}
          </figure>
        )}

        {/* Oral Source Editorial Notice if applicable */}
        {article.hasOralSources && (
          <aside
            aria-label="Oral Source Statement"
            className="p-4 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950 flex items-start gap-3"
          >
            <FaMicrophone className="mt-0.5 text-amber-700 shrink-0 text-sm" />
            <div className="leading-relaxed">
              <strong className="font-semibold">Oral and Field Source Notice:</strong> This reference article includes locally documented testimony from regional elders or knowledge-bearers, reviewed and corroboratively vetted by editorial moderation.
            </div>
          </aside>
        )}

        {/* Main Article Body (Sanitized HTML) */}
        <section
          className="prose prose-slate prose-headings:font-serif prose-headings:font-bold prose-headings:text-[#152033] prose-h2:text-2xl prose-h3:text-xl prose-p:text-[#152033] prose-p:leading-relaxed prose-li:text-[#152033] max-w-none text-base space-y-4"
          dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(revision.contentHTML) }}
        />

        {/* Commercial Advertising Placement (Part 7 & 26: After content, strictly BEFORE Sources) */}
        <AdSlot
          placement="ARTICLE_BEFORE_SOURCES"
          category={article.categoryKey || article.category?.key}
          articleId={article._id}
        />

        {/* ----------------------------------------------------------- */}
        {/* FIRST-CLASS SOURCE BIBLIOGRAPHY                             */}
        {/* ----------------------------------------------------------- */}
        <section id="sources" className="pt-8 border-t border-[#D8E0EA] space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <h2 className="font-serif text-2xl font-bold text-[#152033]">
              Sources
            </h2>
            <span className="text-xs font-mono text-[#667085]">
              {sources.length} cited reference{sources.length === 1 ? "" : "s"}
            </span>
          </div>

          <p className="text-xs text-[#667085] leading-relaxed">
            All statements in this publication are verified against the cited records below:
          </p>

          <ol className="space-y-4 list-decimal list-inside text-xs">
            {sources.map((src, idx) => (
              <li
                key={idx}
                className="p-4 rounded-xl bg-white border border-[#D8E0EA] space-y-1.5"
              >
                {src.type === "web" ? (
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-[#152033] text-sm">
                        {src.title}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-100 text-slate-700">
                        Web source
                      </span>
                    </div>

                    <div className="text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      {src.publisher && <span>Publisher: <strong>{src.publisher}</strong></span>}
                      {src.author && <span>&bull; Author: <strong>{src.author}</strong></span>}
                      {src.publicationDate && <span>&bull; Date: <strong>{src.publicationDate}</strong></span>}
                    </div>

                    <div className="pt-2">
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-800 font-mono text-[11px] underline break-all max-w-full [overflow-wrap:anywhere]"
                      >
                        <span>{src.url}</span>
                        <FaExternalLinkAlt className="text-[9px] shrink-0" />
                      </a>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-[#152033] text-sm">
                        {src.personName}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-100 text-amber-900 font-semibold">
                        Oral source
                      </span>
                    </div>

                    <div className="text-slate-700 space-y-0.5">
                      <div>Role / Authority: <strong>{src.role}</strong></div>
                      {src.location && <div>Location: <strong>{src.location}</strong></div>}
                      {src.interviewDate && (
                        <div>
                          Interview Date: <strong>{new Date(src.interviewDate).toLocaleDateString()}</strong>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ol>
        </section>

        {/* Contributor Profile Card */}
        <section className="pt-6 border-t border-[#D8E0EA]">
          <div className="p-4 sm:p-6 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row items-start gap-3 sm:gap-4">
              {contributor?.avatar ? (
                <img
                  src={contributor.avatar}
                  alt={authorName}
                  className="w-12 h-12 rounded-full object-cover border border-slate-300 shrink-0"
                />
              ) : (
                <FaUserCircle className="text-slate-400 text-4xl shrink-0" />
              )}
              <div className="space-y-1">
                <span className="text-[10px] font-mono uppercase text-slate-400 block tracking-wider">
                  ABOUT THE CONTRIBUTOR
                </span>
                <h3 className="font-bold text-sm text-[#152033]">
                  {authorName}
                </h3>
                {contributor?.bio && (
                  <p className="text-xs text-[#667085] leading-relaxed max-w-md">
                    {contributor.bio}
                  </p>
                )}
              </div>
            </div>

            {authorId && (
              <Link
                to={`/contributors/${authorId}`}
                className="px-4 py-2 rounded-lg bg-white border border-slate-300 hover:border-slate-400 text-xs font-semibold text-[#152033] transition shrink-0"
              >
                View Profile &rarr;
              </Link>
            )}
          </div>
        </section>
      </article>

      {/* ------------------------------------------------------------- */}
      {/* RELATED REFERENCES SECTION                                    */}
      {/* ------------------------------------------------------------- */}
      {related.length > 0 && (
        <aside aria-label="Related References" className="max-w-7xl mx-auto pt-10 border-t border-[#D8E0EA] space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#D8E0EA]">
            <h2 className="font-serif text-2xl font-bold text-[#152033]">
              Related References in {category?.name || "This Category"}
            </h2>
            <Link
              to={`/category/${category?.slug || "places"}`}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Browse Category Archive &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {related.map((rel) => (
              <ArticleCard key={rel._id} article={rel} />
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}
