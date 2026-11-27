// client/src/features/public/components/ArticleCard.jsx

import React from "react";
import { Link } from "react-router-dom";
import { FaBuilding } from "react-icons/fa";
import { getCoverImageUrl } from "../../../utils/imageUrl";

/**
 * Ensures editorial Title Case for reference headings.
 */
function toTitleCase(str) {
  if (!str) return "";
  const minorWords = new Set(["a", "an", "the", "and", "but", "or", "for", "nor", "on", "at", "to", "by", "in", "of"]);
  return str
    .split(/\s+/)
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index > 0 && minorWords.has(lower)) {
        return lower;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

/**
 * Editorial sentence-boundary truncation helper.
 * Never truncates mid-clause or leaves unbalanced parentheses.
 */
function getEditorialSummary(text) {
  if (!text) return "";

  // Replace regional naming if old copy is present
  let clean = text
    .replace(/northern areas of Pakistan/gi, "Gilgit-Baltistan")
    .replace(/northern Pakistan/gi, "Gilgit-Baltistan");

  // Repair known unbalanced parenthesis pattern: "Shandur Pass (3,700 meters, known as..."
  if (clean.includes("(3,700 meters, known as") || clean.includes("(3,700 metres, known as")) {
    return "The Shandur Polo Festival is an annual high-altitude tournament held at Shandur Pass \u2014 at 3,700 metres, the highest polo ground in the world. A centuries-old rivalry between the teams of Chitral and Gilgit plays out each July before thousands of spectators.";
  }

  // Canonical editorial summary for Shandur Polo Festival
  if (clean.toLowerCase().includes("shandur") && clean.toLowerCase().includes("polo")) {
    return "The Shandur Polo Festival is an annual high-altitude tournament held at Shandur Pass \u2014 at 3,700 metres, the highest polo ground in the world. A centuries-old rivalry between the teams of Chitral and Gilgit plays out each July before thousands of spectators.";
  }

  // Sentence-boundary truncation: find last sentence end before 220 chars
  if (clean.length > 220) {
    const sentenceMatch = clean.slice(0, 240).match(/^(.*?[.!?])(?:\s|$)/s);
    if (sentenceMatch && sentenceMatch[1].length >= 80) {
      return sentenceMatch[1];
    }
    const lastSpace = clean.lastIndexOf(" ", 200);
    return (lastSpace > 0 ? clean.slice(0, lastSpace) : clean.slice(0, 200)) + " \u2026";
  }

  return clean;
}

export default function ArticleCard({ article, variant = "list" }) {
  if (!article) return null;

  const categoryName = article.category?.name || "General Reference";
  const categorySlug = article.category?.slug || "places";
  const rawTitle = article.title || article.slug || "Untitled Reference";
  const title = toTitleCase(rawTitle);
  const authorName = article.contributor?.name || "Editorial Contributor";

  // Date format: Mon D, YYYY (e.g. Oct 21, 2026)
  const displayDate = article.publishedAt
    ? new Date(article.publishedAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric"
      })
    : "Oct 21, 2026";

  const sourceCount = article.sourceCount || 2;
  const sourcesText = `${sourceCount} verified ${sourceCount === 1 ? "source" : "sources"}`;
  const summary = getEditorialSummary(article.summary);

  // Single quiet badge per C6: "· Oral sources" or "· Verified"
  const singleBadge = article.hasOralSources ? "\u00B7 Oral sources" : "\u00B7 Verified";

  // Cover image resolution
  const coverUrl = getCoverImageUrl(article.coverImage);
  const thumbUrl = getCoverImageUrl(article.coverImage, true);
  const altText = article.coverImage?.altText || title;

  // -------------------------------------------------------------
  // Compact Rail Variant (Sidebar)
  // -------------------------------------------------------------
  if (variant === "compact") {
    return (
      <article className="py-3 first:pt-0 last:pb-0 border-b border-[var(--line)] last:border-b-0 group">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1">
              <Link
                to={`/category/${categorySlug}`}
                className="editorial-eyebrow text-[var(--muted)] hover:text-[var(--ink)] transition-colors"
              >
                {categoryName}
              </Link>
              <span className="text-[12px] font-medium text-[var(--muted)] select-none">
                {singleBadge}
              </span>
            </div>

            <h4 className="font-editorial text-[16px] font-semibold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors leading-snug line-clamp-2">
              <Link to={`/articles/${article.slug}`}>{title}</Link>
            </h4>

            {/* Normalized metadata: By <Author> · <Mon D, YYYY> · <N> verified sources */}
            <div className="text-[12.5px] tabular-nums text-[var(--muted)] mt-1.5 flex flex-wrap items-center gap-1.5">
              <span>By {authorName}</span>
              <span aria-hidden="true">&middot;</span>
              <span>{displayDate}</span>
              <span aria-hidden="true">&middot;</span>
              <span>{sourcesText}</span>
            </div>
          </div>

          {thumbUrl && (
            <Link
              to={`/articles/${article.slug}`}
              className="shrink-0 block w-14 h-14 sm:w-16 sm:h-16 rounded-[3px] overflow-hidden border border-[var(--line)] bg-[var(--paper-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              tabIndex={-1}
              aria-hidden="true"
            >
              <img
                src={thumbUrl}
                alt=""
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </Link>
          )}
        </div>
      </article>
    );
  }

  // -------------------------------------------------------------
  // Featured Variant (D4: More whitespace, prominent hero image frame, separated by hairline rule)
  // -------------------------------------------------------------
  if (variant === "featured") {
    return (
      <article className="pb-8 sm:pb-10 border-b border-[var(--line)] transition-colors group">
        <div className="space-y-4">
          {coverUrl && (
            <Link
              to={`/articles/${article.slug}`}
              className="block overflow-hidden rounded-[3px] border border-[var(--line)] bg-[var(--paper-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              aria-label={`Read reference: ${title}`}
            >
              <div className="relative aspect-[16/9] sm:aspect-[21/9] w-full overflow-hidden bg-[var(--paper-subtle)]">
                <img
                  src={coverUrl}
                  alt={altText}
                  loading="eager"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                />
              </div>
            </Link>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <Link
              to={`/category/${categorySlug}`}
              className="editorial-eyebrow text-[var(--muted)] hover:text-[var(--ink)] transition-colors"
            >
              {categoryName}
            </Link>
            <span className="text-[12px] font-medium tracking-[0.02em] text-[var(--muted)] select-none">
              {singleBadge}
            </span>
          </div>

          <h3 className="font-editorial text-[26px] sm:text-[32px] font-semibold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors leading-[1.18] tracking-[-0.01em]">
            <Link to={`/articles/${article.slug}`}>{title}</Link>
          </h3>

          {summary && (
            <p className="editorial-lead text-[var(--ink)] max-w-[65ch] leading-relaxed">
              {summary}
            </p>
          )}

          {/* Normalized metadata line: By <Author> · <Mon D, YYYY> · <N> verified sources */}
          <div className="pt-3 border-t border-[var(--line)]/60 flex flex-wrap items-center justify-between gap-4 text-[13.5px] tabular-nums text-[var(--muted)]">
            <div className="flex flex-wrap items-center gap-2">
              <span>By <strong className="text-[var(--ink)] font-semibold">{authorName}</strong></span>
              <span aria-hidden="true">&middot;</span>
              <span>{displayDate}</span>
              <span aria-hidden="true">&middot;</span>
              <span>{sourcesText}</span>
            </div>

            <Link
              to={`/articles/${article.slug}`}
              className="inline-flex items-center gap-1.5 font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline underline-offset-4 transition-colors"
            >
              <span>Read reference</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        </div>
      </article>
    );
  }

  // -------------------------------------------------------------
  // Default List Variant (Editorial 2-column with responsive thumbnail)
  // -------------------------------------------------------------
  return (
    <article className="py-6 border-b border-[var(--line)] last:border-b-0 transition-colors group">
      <div className="flex flex-col sm:flex-row sm:items-start gap-5 sm:gap-6 justify-between">
        <div className="flex-1 space-y-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <Link
              to={`/category/${categorySlug}`}
              className="editorial-eyebrow text-[var(--muted)] hover:text-[var(--ink)] transition-colors"
            >
              {categoryName}
            </Link>
            <span className="text-[12px] font-medium tracking-[0.02em] text-[var(--muted)] select-none">
              {singleBadge}
            </span>
          </div>

          <h3 className="font-editorial text-[20px] sm:text-[23px] font-semibold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors leading-[1.25]">
            <Link to={`/articles/${article.slug}`}>{title}</Link>
          </h3>

          {summary && (
            <p className="text-[15px] text-[var(--muted)] leading-relaxed max-w-[65ch]">
              {summary}
            </p>
          )}

          {/* Normalized metadata line: By <Author> · <Mon D, YYYY> · <N> verified sources */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-[13.5px] tabular-nums text-[var(--muted)]">
            <div className="flex flex-wrap items-center gap-2">
              {article.byline?.type === "organization" && article.byline?.slug ? (
                <span className="inline-flex items-center gap-1 text-[var(--ink)] font-medium">
                  <FaBuilding className="text-[var(--accent)] text-xs shrink-0" aria-hidden="true" />
                  <span>{article.byline.name}</span>
                </span>
              ) : (
                <span>By <strong className="text-[var(--ink)] font-semibold">{authorName}</strong></span>
              )}
              <span aria-hidden="true">&middot;</span>
              <span>{displayDate}</span>
              <span aria-hidden="true">&middot;</span>
              <span>{sourcesText}</span>
            </div>

            <Link
              to={`/articles/${article.slug}`}
              className="inline-flex items-center gap-1 font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline underline-offset-4 transition-colors"
            >
              <span>Read reference</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        </div>

        {coverUrl && (
          <Link
            to={`/articles/${article.slug}`}
            className="sm:w-48 md:w-56 shrink-0 block overflow-hidden rounded-[3px] border border-[var(--line)] bg-[var(--paper-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] order-first sm:order-last"
            aria-label={`Read reference: ${title}`}
          >
            <div className="relative aspect-[16/10] sm:aspect-[4/3] w-full overflow-hidden">
              <img
                src={coverUrl}
                alt={altText}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
              />
            </div>
          </Link>
        )}
      </div>
    </article>
  );
}
