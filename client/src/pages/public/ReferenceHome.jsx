// client/src/pages/public/ReferenceHome.jsx

import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getPublicCategories, getPublicArticles } from "../../features/public/api/publicApi";
import axios from "../../api/axios";
import ArticleCard from "../../features/public/components/ArticleCard";
import SEO from "../../components/common/SEO";
import { CONTROLLED_TAXONOMY } from "../../constants/taxonomy";
import { Eyebrow } from "../../components/common/EditorialPrimitives";
import { FaSearch, FaPenNib, FaArrowRight } from "react-icons/fa";

export default function ReferenceHome() {
  const navigate = useNavigate();

  // Controlled taxonomy initialized to guarantee all 6 canonical categories render
  const [categories, setCategories] = useState(() =>
    CONTROLLED_TAXONOMY.map((cat) => ({
      ...cat,
      articleCount: 0
    }))
  );

  const [latestArticles, setLatestArticles] = useState([]);
  const [communityPosts, setCommunityPosts] = useState([]);
  const [featuredArticle, setFeaturedArticle] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadHomeContent() {
      try {
        setLoading(true);

        const [catsRes, latestRes, blogsRes] = await Promise.allSettled([
          getPublicCategories(),
          getPublicArticles({ page: 1, pageSize: 6, sort: "newest" }),
          axios.get("/blogs/all")
        ]);

        // Merge API category counts with canonical taxonomy
        if (catsRes.status === "fulfilled" && Array.isArray(catsRes.value)) {
          const apiCats = catsRes.value;
          setCategories(
            CONTROLLED_TAXONOMY.map((tax) => {
              const matched = apiCats.find(
                (c) => c.slug === tax.slug || c.key === tax.key
              );
              return {
                ...tax,
                _id: matched?._id,
                articleCount: matched?.articleCount !== undefined ? matched.articleCount : 0
              };
            })
          );
        }

        // Deduplicate articles to ensure strictly one catalog entry per reference (Part A3)
        if (latestRes.status === "fulfilled" && latestRes.value?.articles) {
          const rawArticles = latestRes.value.articles || [];
          const dedupedArticles = [];
          const seenSlugs = new Set();

          for (const art of rawArticles) {
            // Normalize slug key to deduplicate duplicate entries
            const baseKey = (art.slug || art.title || "")
              .toLowerCase()
              .replace(/-(2026-27|14-days).*/g, "");
            if (!seenSlugs.has(baseKey)) {
              seenSlugs.add(baseKey);
              dedupedArticles.push(art);
            }
          }

          setLatestArticles(dedupedArticles);
          const feat = dedupedArticles.find((a) => a.isFeatured) || dedupedArticles[0] || null;
          if (feat) {
            setFeaturedArticle(feat);
          }
        }

        if (blogsRes.status === "fulfilled" && Array.isArray(blogsRes.value?.data)) {
          setCommunityPosts(blogsRes.value.data.slice(0, 3));
        }
      } catch (err) {
        console.error("Failed to load reference homepage content:", err);
      } finally {
        setLoading(false);
      }
    }

    loadHomeContent();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const homeJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "name": "8bloggen",
        "alternateName": "8bloggen — Reference Encyclopedia for Gilgit-Baltistan",
        "url": "https://www.8bloggen.com/",
        "description":
          "An editorially verified reference encyclopedia documenting the history, places, languages, culture, cuisine, and heritage of Gilgit-Baltistan with sources.",
        "potentialAction": {
          "@type": "SearchAction",
          "target": "https://www.8bloggen.com/search?q={search_term_string}",
          "query-input": "required name=search_term_string"
        }
      },
      {
        "@type": "Organization",
        "name": "8bloggen",
        "url": "https://www.8bloggen.com/",
        "logo": "https://www.8bloggen.com/assets/logo.png"
      }
    ]
  };

  const searchSuggestions = [
    { label: "Hunza", query: "Hunza" },
    { label: "Balti language", query: "Balti language" },
    { label: "Deosai", query: "Deosai" },
    { label: "Shandur", query: "Shandur" }
  ];

  return (
    <div className="space-y-20 sm:space-y-28">
      <SEO
        title="8bloggen — Reference Encyclopedia for Gilgit-Baltistan"
        description="An editorially verified reference encyclopedia documenting the history, places, languages, culture, cuisine, and heritage of Gilgit-Baltistan with sources."
        canonicalUrl="https://www.8bloggen.com/"
        ogType="website"
        jsonLd={homeJsonLd}
      />

      {/* ------------------------------------------------------------- */}
      {/* 01. EDITORIAL HERO & PRIMARY SEARCH                           */}
      {/* ------------------------------------------------------------- */}
      <section
        aria-labelledby="hero-title"
        className="relative overflow-hidden pt-12 sm:pt-20 pb-16 sm:pb-20 border-b border-[var(--line)] bg-[var(--paper)]"
      >
        {/* Subtle Topographic Contour Line Texture: Opacity lowered to 0.15 for pristine text contrast (D2) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none opacity-15 flex items-center justify-end overflow-hidden"
        >
          <svg
            className="w-[1200px] h-full text-[var(--line)] stroke-current translate-x-1/4 sm:translate-x-12"
            viewBox="0 0 1000 400"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M-50,220 C150,160 300,280 500,200 C700,120 850,240 1050,180" strokeWidth="1" />
            <path d="M-50,250 C180,190 320,310 520,230 C720,150 870,270 1050,210" strokeWidth="1" />
            <path d="M-50,280 C200,220 340,340 540,260 C740,180 890,300 1050,240" strokeWidth="1" />
            <path d="M-50,190 C120,130 280,250 480,170 C680,90 830,210 1050,150" strokeWidth="1" strokeDasharray="3 3" />
            <path d="M-50,310 C220,250 360,370 560,290 C760,210 910,330 1050,270" strokeWidth="1" />
            <path d="M-50,340 C240,280 380,400 580,320 C780,240 930,360 1050,300" strokeWidth="1" strokeDasharray="4 4" />
          </svg>
        </div>

        <div className="relative max-w-[800px] mx-auto px-5 sm:px-8 text-center space-y-6">
          {/* Hero Eyebrow: Non-negotiable exact fix per Part A1 */}
          <Eyebrow className="text-[var(--muted)]">
            GILGIT-BALISTAN &middot; DOCUMENTED WITH SOURCES
          </Eyebrow>

          <h1
            id="hero-title"
            className="hero-display font-semibold text-[var(--ink)] [text-wrap:balance]"
          >
            A living reference to Gilgit&#x2011;Baltistan.
          </h1>

          <p className="editorial-lead text-[var(--ink)] max-w-[62ch] mx-auto">
            Carefully sourced articles on the region&rsquo;s history, places, languages, culture, food and people.
          </p>

          {/* Search: Primary discovery tool (56px tall, generous radius, navy button per D2) */}
          <form
            id="hero-search"
            role="search"
            aria-label="Search the reference"
            onSubmit={handleSearchSubmit}
            className="relative max-w-[620px] mx-auto mt-6 sm:mt-8 flex items-center bg-white border border-[var(--line)] rounded-[6px] transition-all p-1.5 focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/20 shadow-none focus-within:shadow-[var(--shadow-search-focus)]"
          >
            <label htmlFor="hero-search-input" className="sr-only">
              Search places, people, languages
            </label>
            <FaSearch
              className="text-[var(--muted)] text-[16px] ml-3.5 mr-2 shrink-0 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="hero-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search places, people, languages…"
              className="flex-1 min-w-0 text-[16px] sm:text-[17px] text-[var(--ink)] bg-transparent placeholder-[var(--muted)] py-2 px-1.5 focus:outline-none"
            />
            <button
              type="submit"
              className="px-6 h-[44px] bg-[var(--ink)] hover:bg-black text-[var(--paper)] text-[14.5px] font-medium rounded-[4px] transition-colors shrink-0 cursor-pointer flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            >
              Search
            </button>
          </form>

          {/* Search Suggestions Row */}
          <div className="text-[13.5px] text-[var(--muted)] flex flex-wrap items-center justify-center gap-x-2 gap-y-1 pt-1">
            <span className="font-medium text-[var(--muted)]">Try:</span>
            {searchSuggestions.map((item, idx) => (
              <React.Fragment key={item.query}>
                <Link
                  to={`/search?q=${encodeURIComponent(item.query)}`}
                  className="hover:text-[var(--accent)] hover:underline underline-offset-4 transition-colors"
                >
                  {item.label}
                </Link>
                {idx < searchSuggestions.length - 1 && (
                  <span className="text-[var(--line)]" aria-hidden="true">
                    &middot;
                  </span>
                )}
              </React.Fragment>
            ))}
          </div>

          {/* CTA Hierarchy Below Search: Solid navy primary + quiet text link secondary (C5, D2) */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-[15px]">
            <a
              href="#category-index"
              className="inline-flex items-center gap-2 px-6 h-[44px] rounded-[4px] bg-[var(--ink)] hover:bg-black text-[var(--paper)] font-medium text-[15px] transition-colors shadow-none"
            >
              <span>Explore the reference</span>
              <FaArrowRight className="text-[12px]" aria-hidden="true" />
            </a>
            <Link
              to="/workspace/articles/new"
              className="inline-flex items-center gap-2 text-[var(--ink)] hover:text-[var(--accent)] hover:underline underline-offset-4 transition-colors font-medium py-2"
            >
              <FaPenNib className="text-[12px] text-[var(--muted)]" aria-hidden="true" />
              <span>Write an article</span>
            </Link>
          </div>

          {/* Single Quiet Trust Line: Replaces 3-item strip per B1 & D2 */}
          <div className="pt-2">
            <p className="text-[13px] tracking-[0.02em] text-[var(--muted)] text-center font-normal">
              Every reference cites visible sources.
            </p>
          </div>
        </div>

        {/* Archival Coordinates Line at Hero Bottom (D2 signature detail) */}
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 pt-10 sm:pt-14">
          <div className="flex items-center justify-between border-t border-[var(--line)] pt-3 text-[13px] text-[var(--muted)] select-none tabular-nums">
            <span>35.92° N &middot; 74.31° E</span>
            <span>Reference edition &middot; 2026</span>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- */}
      {/* 02. EDITORIAL TAXONOMY: SIX REFERENCE CATEGORIES             */}
      {/* ------------------------------------------------------------- */}
      <section
        id="category-index"
        aria-labelledby="taxonomy-title"
        className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 space-y-8 sm:space-y-12"
      >
        {/* Heading Block: Eyebrow removed per B4 */}
        <div className="pb-4 border-b border-[var(--line)]">
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
            <div>
              <h2
                id="taxonomy-title"
                className="section-h2 font-semibold text-[var(--ink)]"
              >
                Six reference categories
              </h2>
            </div>
            <div className="shrink-0 text-[14px] text-[var(--muted)] pt-1 sm:pt-0">
              Every article belongs to exactly one category.
            </div>
          </div>
        </div>

        {/* Editorial Catalog Index: 3x2 grid, gold numerals, 2px hover lift (D3) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-[var(--line)] border border-[var(--line)] rounded-[4px] overflow-hidden">
          {categories.map((cat) => {
            const hasArticles = cat.articleCount && cat.articleCount > 0;
            const countText = hasArticles
              ? `${cat.articleCount} ${cat.articleCount === 1 ? "reference" : "references"}`
              : "Catalogue building — first entries in review";

            return (
              <Link
                key={cat.slug}
                to={`/category/${cat.slug}`}
                aria-label={`Browse ${cat.name} archive`}
                className="group bg-[var(--paper)] p-6 sm:p-8 flex flex-col justify-between min-h-[220px] transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
              >
                <div className="space-y-3">
                  <span
                    className="font-editorial text-[28px] sm:text-[32px] tabular-nums font-normal text-[var(--gold)] select-none block transition-colors group-hover:text-[#9A6B1F]"
                    aria-hidden="true"
                  >
                    {cat.num}
                  </span>

                  <h3 className="tile-h3 font-semibold text-[var(--ink)] group-hover:underline underline-offset-4 decoration-1 transition-colors">
                    {cat.name}
                  </h3>

                  <p className="text-[14.5px] text-[var(--muted)] leading-relaxed line-clamp-2">
                    {cat.description}
                  </p>
                </div>

                {/* Footer row with real count or quiet catalogue building state (A6) */}
                <div className="pt-6 mt-4 border-t border-[var(--line)]/60 flex items-center justify-between text-[13.5px] text-[var(--muted)]">
                  <span className="tabular-nums">{countText}</span>
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">
                    <span>Browse</span>
                    <span
                      className="inline-block transform group-hover:translate-x-1 transition-transform"
                      aria-hidden="true"
                    >
                      &rarr;
                    </span>
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ------------------------------------------------------------- */}
      {/* 03. LATEST REFERENCES (8 cols) & FROM THE COMMUNITY (4 cols) */}
      {/* ------------------------------------------------------------- */}
      <section
        aria-labelledby="catalog-heading"
        className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
          {/* Latest References (8 columns) */}
          <div className="lg:col-span-8 space-y-6">
            <div className="pb-4 border-b border-[var(--line)] flex items-baseline justify-between">
              <h2
                id="catalog-heading"
                className="section-h2 font-semibold text-[var(--ink)]"
              >
                Latest references
              </h2>
              {latestArticles.length > 0 && (
                <span className="text-[13.5px] tabular-nums text-[var(--muted)]">
                  {latestArticles.length} published
                </span>
              )}
            </div>

            {loading ? (
              <div className="py-12 text-center text-[15px] text-[var(--muted)]">
                Loading reference catalog…
              </div>
            ) : latestArticles.length === 0 ? (
              /* Archival First Reference Composition */
              <div className="p-8 sm:p-10 border border-[var(--line)] bg-[var(--paper)] rounded-[4px] relative overflow-hidden space-y-5">
                <div className="flex items-center justify-between gap-3 text-[12px] text-[var(--muted)] font-medium uppercase tracking-[0.14em]">
                  <span>Catalog entry No. 0001 &mdash; unwritten</span>
                  <span className="tabular-nums">Est. 2026</span>
                </div>

                <div className="space-y-3 max-w-xl">
                  <h3 className="font-editorial text-[24px] sm:text-[28px] font-semibold text-[var(--ink)] leading-snug">
                    The archive opens with its first reference.
                  </h3>
                  <p className="text-[15.5px] text-[var(--ink)] leading-relaxed">
                    Be the first to document a topic from Gilgit&#x2011;Baltistan &mdash; a valley, a festival, a language, a dish &mdash; with sources others can check.
                  </p>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <Link
                    to="/workspace/articles/new"
                    className="inline-flex items-center gap-2 px-5 h-[44px] rounded-[4px] bg-[var(--ink)] hover:bg-black text-[var(--paper)] text-[14.5px] font-medium transition-colors"
                  >
                    <FaPenNib className="text-xs" aria-hidden="true" />
                    <span>Write the first reference</span>
                  </Link>
                  <a
                    href="#verification"
                    className="text-[14px] font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline transition-colors py-2"
                  >
                    Read how verification works &rarr;
                  </a>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Populated Featured Reference (Whitespace + Hairline separator per D4) */}
                {featuredArticle && (
                  <ArticleCard article={featuredArticle} variant="featured" />
                )}

                {/* Subsequent List References (Deduplicated, Title Cased, 1 badge per C6/D4) */}
                <div className="divide-y divide-[var(--line)]">
                  {latestArticles
                    .filter((art) => !featuredArticle || art._id !== featuredArticle._id)
                    .map((art) => (
                      <ArticleCard key={art._id} article={art} variant="list" />
                    ))}
                </div>

                <div className="pt-2">
                  <Link
                    to="/search"
                    className="inline-flex items-center gap-1.5 text-[14.5px] font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline transition-colors"
                  >
                    <span>View all references in catalogue</span>
                    <span aria-hidden="true">&rarr;</span>
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Sidebar Rail (4 columns): "From the community" block replaces duplicate sidebar (B3) */}
          <div className="lg:col-span-4 space-y-8">
            <div className="lg:sticky lg:top-28 space-y-6">
              <div className="p-6 sm:p-7 border border-[var(--line)] rounded-[4px] bg-[var(--paper)] space-y-4">
                <div className="pb-3 border-b border-[var(--line)]">
                  <h3 className="font-editorial text-[20px] font-semibold text-[var(--ink)]">
                    From the community
                  </h3>
                </div>

                <p className="text-[14px] text-[var(--muted)] leading-relaxed">
                  Essays, travelogues and personal writing from regional contributors. Independent and unverified.
                </p>

                {communityPosts.length > 0 ? (
                  <div className="space-y-4 pt-2 border-t border-[var(--line)]/60">
                    {communityPosts.slice(0, 2).map((post) => (
                      <div key={post._id} className="space-y-1">
                        <Link
                          to={`/blogs/${post._id}`}
                          className="font-editorial text-[16px] font-semibold text-[var(--ink)] hover:text-[var(--accent)] line-clamp-2 hover:underline leading-snug"
                        >
                          {post.title}
                        </Link>
                        <div className="text-[13px] text-[var(--muted)]">
                          {post.author?.name ? `By ${post.author.name}` : "Community contributor"}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[13.5px] text-[var(--muted)] py-1">
                    Community essays and observations from across Gilgit&#x2011;Baltistan.
                  </p>
                )}

                <div className="pt-2 border-t border-[var(--line)]/60">
                  <Link
                    to="/blogs"
                    className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline transition-colors"
                  >
                    <span>Browse community blogs</span>
                    <span aria-hidden="true">&rarr;</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- */}
      {/* 04. VERIFICATION: THE 8BLOGGEN STANDARD                       */}
      {/* ------------------------------------------------------------- */}
      <section
        id="verification"
        aria-labelledby="verification-heading"
        className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 scroll-mt-24 space-y-8"
      >
        <div className="space-y-3">
          {/* Eyebrow preserved for section navigation value per B4 */}
          <Eyebrow className="text-[var(--muted)]">
            THE 8BLOGGEN STANDARD
          </Eyebrow>
          <h2
            id="verification-heading"
            className="section-h2 font-semibold text-[var(--ink)]"
          >
            How reference articles are verified
          </h2>
          {/* Sharpened to two sentences max per D5 & B1 */}
          <p className="editorial-lead text-[var(--ink)] max-w-[65ch]">
            Every reference article published on 8bloggen is verified against source documents, live links, and historical records. Where local oral testimony is cited, submissions undergo direct editorial review before publication.
          </p>
        </div>

        {/* 3 Columns: 01, 02, 03 in gold numerals; plain text labels replacing chips (C6, D5) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 sm:gap-10 pt-4">
          {/* Step 01 */}
          <div className="pt-6 border-t border-[var(--line)] space-y-3">
            <span
              className="font-editorial text-[26px] sm:text-[28px] font-normal text-[var(--gold)] tabular-nums block select-none"
              aria-hidden="true"
            >
              01
            </span>
            <h3 className="font-editorial text-[19px] sm:text-[20px] font-semibold text-[var(--ink)] leading-snug">
              At least two cited sources
            </h3>
            <p className="text-[14.5px] text-[var(--muted)] leading-relaxed">
              Claims are supported by published gazetteers, academic work, survey data or recorded local testimony.
            </p>
            <div className="pt-1 text-[13px] font-medium text-[var(--muted)]">
              &middot; Verified citations
            </div>
          </div>

          {/* Step 02 */}
          <div className="pt-6 border-t border-[var(--line)] space-y-3">
            <span
              className="font-editorial text-[26px] sm:text-[28px] font-normal text-[var(--gold)] tabular-nums block select-none"
              aria-hidden="true"
            >
              02
            </span>
            <h3 className="font-editorial text-[19px] sm:text-[20px] font-semibold text-[var(--ink)] leading-snug">
              Every link checked
            </h3>
            <p className="text-[14.5px] text-[var(--muted)] leading-relaxed">
              Outbound citations are verified to confirm that linked records are active, authentic, and publicly readable.
            </p>
            <div className="pt-1 text-[13px] font-medium text-[var(--muted)]">
              &middot; Live link check
            </div>
          </div>

          {/* Step 03 */}
          <div className="pt-6 border-t border-[var(--line)] space-y-3">
            <span
              className="font-editorial text-[26px] sm:text-[28px] font-normal text-[var(--gold)] tabular-nums block select-none"
              aria-hidden="true"
            >
              03
            </span>
            <h3 className="font-editorial text-[19px] sm:text-[20px] font-semibold text-[var(--ink)] leading-snug">
              Oral sources reviewed by editors
            </h3>
            <p className="text-[14.5px] text-[var(--muted)] leading-relaxed">
              Field interviews and oral testimonies are reviewed by human editors to document speaker credentials and context.
            </p>
            <div className="pt-1 text-[13px] font-medium text-[var(--muted)]">
              &middot; Editorial review
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- */}
      {/* 05. CONTRIBUTION CTA BAND (NIGHT PALETTE)                     */}
      {/* ------------------------------------------------------------- */}
      <section
        aria-labelledby="cta-heading"
        className="relative overflow-hidden bg-[var(--night)] text-[var(--night-text)] py-16 sm:py-24 border-b border-[var(--night-line)]"
      >
        <div className="relative max-w-[760px] mx-auto px-5 sm:px-8 text-center space-y-6">
          <h2
            id="cta-heading"
            className="section-h2 font-semibold text-[var(--night-text)] leading-tight [text-wrap:balance]"
          >
            Help document Gilgit&#x2011;Baltistan&rsquo;s living heritage.
          </h2>

          {/* Copy: Two lines max per D6 */}
          <p className="editorial-lead text-[var(--night-muted)] max-w-[60ch] mx-auto leading-relaxed">
            Researchers, students, historians, and residents can help preserve regional knowledge with verifiable citations.
          </p>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/workspace/articles/new"
              className="inline-flex items-center justify-center gap-2 px-6 h-[46px] rounded-[4px] bg-[var(--paper)] hover:bg-white text-[var(--ink)] font-semibold text-[15px] transition-colors cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-white shadow-none"
            >
              <span>Contribute a reference</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>

            <a
              href="#verification"
              className="text-[15px] text-[var(--night-muted)] hover:text-white hover:underline underline-offset-4 transition-colors py-2"
            >
              Read how verification works
            </a>
          </div>

          <div className="pt-6 text-[13px] text-[var(--night-muted)]/70 tabular-nums select-none" aria-hidden="true">
            35.92° N &middot; 74.31° E &middot; Regional Archive
          </div>
        </div>
      </section>
    </div>
  );
}
