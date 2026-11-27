// client/src/pages/public/CategoryArchive.jsx

import React, { useState, useEffect } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { getPublicCategories, getPublicArticles } from "../../features/public/api/publicApi";
import ArticleCard from "../../features/public/components/ArticleCard";
import SEO from "../../components/common/SEO";
import Pagination from "../../components/common/Pagination";
import { FaPenNib, FaBookOpen } from "react-icons/fa";

export default function CategoryArchive() {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const [category, setCategory] = useState(null);
  const [articles, setArticles] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [sortOrder, setSortOrder] = useState(searchParams.get("sort") || "newest");

  const currentPage = parseInt(searchParams.get("page") || "1", 10);

  useEffect(() => {
    async function loadCategoryData() {
      try {
        setLoading(true);
        const [cats, articleData] = await Promise.all([
          getPublicCategories(),
          getPublicArticles({
            category: slug,
            page: currentPage,
            pageSize: 12,
            sort: sortOrder
          })
        ]);

        const currentCat = (cats || []).find((c) => c.slug === slug || c.key === slug);
        setCategory(currentCat || null);

        setArticles(articleData?.articles || []);
        if (articleData?.pagination) {
          setPagination(articleData.pagination);
        }
      } catch (err) {
        console.error("Failed to load category archive:", err);
      } finally {
        setLoading(false);
      }
    }

    loadCategoryData();
  }, [slug, currentPage, sortOrder]);

  const handleSortChange = (newSort) => {
    setSortOrder(newSort);
    const params = new URLSearchParams(searchParams);
    params.set("sort", newSort);
    params.set("page", "1");
    setSearchParams(params);
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > pagination.totalPages) return;
    const params = new URLSearchParams(searchParams);
    params.set("page", newPage.toString());
    setSearchParams(params);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (!loading && !category) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <SEO
          title="Category Not Found — 8bloggen"
          description="The requested reference category does not exist."
          noindex={true}
          robots="noindex, nofollow"
        />
        <h1 className="font-serif text-2xl font-normal text-[var(--ink)]">
          Category Not Found
        </h1>
        <p className="text-sm text-[var(--muted)]">
          The category archive &ldquo;{slug}&rdquo; is not part of the controlled reference taxonomy.
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-[var(--accent)] font-medium hover:underline"
          >
            &larr; Return to Reference Catalog
          </Link>
        </div>
      </div>
    );
  }

  const categoryName = category?.name || slug?.replace("-", " ") || "Category Archive";
  const canonicalUrl =
    currentPage > 1
      ? `https://www.8bloggen.com/category/${slug}?page=${currentPage}`
      : `https://www.8bloggen.com/category/${slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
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
        "name": categoryName,
        "item": `https://www.8bloggen.com/category/${slug}`
      }
    ]
  };

  return (
    <div className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 py-10 sm:py-16 space-y-8 sm:space-y-12 pb-24">
      <SEO
        title={`${categoryName} — 8bloggen Reference`}
        description={
          category?.description ||
          `Explore verified reference articles on ${categoryName} in Gilgit-Baltistan with sources.`
        }
        canonicalUrl={canonicalUrl}
        ogType="website"
        jsonLd={jsonLd}
      />

      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="text-xs text-[var(--muted)] flex flex-wrap items-center gap-2">
        <Link to="/" className="hover:text-[var(--ink)] hover:underline transition-colors">
          Reference Catalog
        </Link>
        <span aria-hidden="true">&middot;</span>
        <span className="text-[var(--ink)] font-medium">{categoryName}</span>
      </nav>

      {/* Category Header Card */}
      <header className="p-6 sm:p-10 rounded-[4px] bg-white border border-[var(--line)] space-y-4 text-left shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="editorial-eyebrow text-[var(--muted)]">
            {category?.displayOrder ? `CATEGORY 0${category.displayOrder}` : "REFERENCE CATEGORY"}
          </span>
          <span className="text-xs font-mono text-[var(--muted)] bg-[var(--paper)] border border-[var(--line)] px-2.5 py-1 rounded-[4px]">
            {pagination.total > 0
              ? `${pagination.total} verified reference${pagination.total === 1 ? "" : "s"}`
              : "Catalogue building"}
          </span>
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl lg:text-[2.65rem] font-normal text-[var(--ink)] tracking-tight">
          {categoryName}
        </h1>

        {category?.description && (
          <p className="text-base text-[var(--muted)] max-w-3xl leading-relaxed">
            {category.description}
          </p>
        )}

        {/* Sort Controls (shown when multiple references exist) */}
        {pagination.total > 1 && (
          <div className="pt-4 border-t border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <span className="text-[var(--muted)]">Sort references:</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSortChange("newest")}
                className={`px-3 py-1.5 rounded-[4px] text-xs font-medium transition cursor-pointer ${
                  sortOrder === "newest"
                    ? "bg-[var(--ink)] text-[var(--paper)]"
                    : "bg-[var(--paper)] text-[var(--ink)] border border-[var(--line)] hover:bg-white"
                }`}
              >
                Newest Additions
              </button>
              <button
                type="button"
                onClick={() => handleSortChange("recently-updated")}
                className={`px-3 py-1.5 rounded-[4px] text-xs font-medium transition cursor-pointer ${
                  sortOrder === "recently-updated"
                    ? "bg-[var(--ink)] text-[var(--paper)]"
                    : "bg-[var(--paper)] text-[var(--ink)] border border-[var(--line)] hover:bg-white"
                }`}
              >
                Recently Updated
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Articles Feed */}
      {loading ? (
        <div className="p-16 text-center text-sm text-[var(--muted)] font-mono">
          Loading {categoryName} references&hellip;
        </div>
      ) : articles.length === 0 ? (
        /* Dignified Empty State (Part A6 compliance) */
        <div className="p-10 sm:p-14 rounded-[4px] bg-white border border-[var(--line)] text-center space-y-4 max-w-xl mx-auto shadow-none">
          <span className="editorial-eyebrow text-[var(--muted)] block">
            CATALOGUE BUILDING &middot; FIRST ENTRIES IN REVIEW
          </span>
          <h2 className="font-serif text-2xl font-normal text-[var(--ink)]">
            No published references in this category yet.
          </h2>
          <p className="text-sm text-[var(--muted)] leading-relaxed max-w-md mx-auto">
            Topics in {categoryName} are currently undergoing primary source verification and editorial review.
          </p>
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/workspace/articles/new"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[var(--ink)] hover:bg-[#1a2c47] text-[var(--paper)] rounded-[4px] text-xs font-medium transition cursor-pointer"
            >
              <FaPenNib className="text-[11px]" aria-hidden="true" />
              <span>Contribute a reference</span>
            </Link>
            <Link
              to="/"
              className="w-full sm:w-auto inline-flex items-center justify-center px-4 py-2.5 text-xs text-[var(--ink)] hover:underline font-medium"
            >
              &larr; Return to catalog
            </Link>
          </div>
        </div>
      ) : (
        /* Populated References Feed */
        <div className="space-y-8">
          <div className="bg-white border border-[var(--line)] rounded-[4px] p-6 sm:p-8 divide-y divide-[var(--line)] shadow-none">
            {articles.map((art) => (
              <ArticleCard key={art._id} article={art} variant="list" />
            ))}
          </div>

          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              itemLabel="references"
              onPageChange={handlePageChange}
            />
          )}
        </div>
      )}
    </div>
  );
}
