// client/src/pages/public/SearchResults.jsx

import React, { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { searchPublicArticles, getPublicCategories } from "../../features/public/api/publicApi";
import ArticleCard from "../../features/public/components/ArticleCard";
import SEO from "../../components/common/SEO";
import AdSlot from "../../components/common/AdSlot";
import Pagination from "../../components/common/Pagination";
import { CONTROLLED_TAXONOMY } from "../../constants/taxonomy";
import { FaSearch, FaChevronLeft, FaChevronRight } from "react-icons/fa";

export default function SearchResults() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get("q") || "";
  const categoryParam = searchParams.get("category") || "";
  const pageParam = parseInt(searchParams.get("page") || "1", 10);

  const [inputVal, setInputVal] = useState(q);
  const [categories, setCategories] = useState(CONTROLLED_TAXONOMY);
  const [results, setResults] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function loadTaxonomy() {
      try {
        const cats = await getPublicCategories();
        if (Array.isArray(cats) && cats.length > 0) {
          setCategories(cats);
        }
      } catch (err) {
        console.warn("Using default controlled taxonomy for search filters:", err);
      }
    }
    loadTaxonomy();
  }, []);

  useEffect(() => {
    setInputVal(q);
    if (!q.trim()) {
      setResults([]);
      setPagination({ page: 1, total: 0, totalPages: 0 });
      return;
    }

    async function executeSearch() {
      try {
        setLoading(true);
        const data = await searchPublicArticles({
          q: q.trim(),
          category: categoryParam,
          page: pageParam,
          pageSize: 12
        });

        setResults(data.results || []);
        if (data.pagination) {
          setPagination(data.pagination);
        }
      } catch (err) {
        console.error("Search query failed:", err);
      } finally {
        setLoading(false);
      }
    }

    executeSearch();
  }, [q, categoryParam, pageParam]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (inputVal.trim()) {
      const params = new URLSearchParams();
      params.set("q", inputVal.trim());
      if (categoryParam) params.set("category", categoryParam);
      params.set("page", "1");
      setSearchParams(params);
    }
  };

  const handleCategoryFilter = (catSlug) => {
    const params = new URLSearchParams(searchParams);
    if (!catSlug) {
      params.delete("category");
    } else {
      params.set("category", catSlug);
    }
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 pb-20">
      <SEO
        title={q ? `Search: "${q}"` : "Search Reference Catalog"}
        description="Search across verified reference articles on the history, geography, culture, languages, food, and people of Gilgit-Baltistan."
        canonicalUrl="https://www.8bloggen.com/search"
        ogType="website"
        noindex={true}
      />

      {/* Search Header Form */}
      <div className="max-w-3xl mx-auto text-center space-y-4">
        <h1 className="font-serif text-3xl font-bold text-[#152033]">
          Search Reference Catalog
        </h1>
        <form onSubmit={handleSubmit} className="relative">
          <input
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder="Search places, people, languages..."
            className="w-full text-sm rounded-xl border border-[#D8E0EA] bg-white pl-10 sm:pl-12 pr-22 sm:pr-28 py-3 sm:py-3.5 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition"
          />
          <FaSearch className="absolute left-3.5 sm:left-4.5 top-3.5 sm:top-4 text-slate-400 text-sm pointer-events-none" />
          <button
            type="submit"
            className="absolute right-1.5 top-1.5 sm:right-2 sm:top-2 px-3 sm:px-4 py-1.5 sm:py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition min-h-[36px]"
          >
            Search
          </button>
        </form>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 pt-2">
          <button
            type="button"
            onClick={() => handleCategoryFilter("")}
            className={`px-3 py-1 rounded-full text-xs font-medium transition ${
              !categoryParam
                ? "bg-[#152033] text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => handleCategoryFilter(cat.slug)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                categoryParam === cat.slug
                  ? "bg-blue-700 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Results Header */}
      {q && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#D8E0EA] text-xs text-[#667085]">
          <div>
            <span>Showing results for &ldquo;</span>
            <strong className="text-[#152033] font-semibold">{q}</strong>
            <span>&rdquo;</span>
            {categoryParam && (
              <span> in <strong className="text-blue-700">{categoryParam}</strong></span>
            )}
          </div>
          <span className="font-mono">{pagination.total} reference{pagination.total === 1 ? "" : "s"} found</span>
        </div>
      )}

      {/* Results List */}
      {loading ? (
        <div className="p-16 text-center text-xs text-slate-400">
          Searching verified references...
        </div>
      ) : !q.trim() ? (
        <div className="p-16 text-center text-xs text-slate-400">
          Enter a search query to explore regional reference articles.
        </div>
      ) : results.length === 0 ? (
        <div className="p-16 rounded-2xl bg-white border border-[#D8E0EA] text-center space-y-3 max-w-lg mx-auto">
          <FaSearch className="mx-auto text-2xl text-slate-300" />
          <h2 className="font-serif text-xl font-bold text-[#152033]">
            No references found for &ldquo;{q}&rdquo;
          </h2>
          <p className="text-xs text-[#667085]">
            Try using broader keywords, checking for alternate spellings, or exploring by category.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {results.map((art) => (
              <ArticleCard key={art._id} article={art} />
            ))}
          </div>

          {/* Unmistakably Labeled Inline Search Ad (Part 29) */}
          <AdSlot
            placement="SEARCH_FEED_INLINE"
            category={categoryParam}
          />

          {/* Pagination */}
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            itemLabel="results"
            onPageChange={handlePageChange}
          />
        </div>
      )}
    </div>
  );
}
