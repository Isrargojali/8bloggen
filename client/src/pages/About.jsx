// client/src/pages/About.jsx

import React from "react";
import { Link } from "react-router-dom";
import SEO from "../components/common/SEO";
import { CONTROLLED_TAXONOMY } from "../constants/taxonomy";
import { Eyebrow, EditorialRule } from "../components/common/EditorialPrimitives";

export default function About() {
  return (
    <div className="bg-[var(--color-page)] py-12 sm:py-20">
      <SEO
        title="About 8bloggen — A Reference for Gilgit-Baltistan"
        description="Learn about 8bloggen, the regional reference encyclopedia documenting the history, places, culture, languages, food, and people of Gilgit-Baltistan with verified sources."
        canonicalUrl="https://www.8bloggen.com/about"
        ogType="website"
      />

      <div className="max-w-[800px] mx-auto px-5 sm:px-8 space-y-16 sm:space-y-20 text-left">
        {/* ------------------------------------------------------------- */}
        {/* 01. PAGE INTRO                                                */}
        {/* ------------------------------------------------------------- */}
        <header className="space-y-4 pb-10 border-b border-[var(--color-rule-strong)]">
          <Eyebrow className="text-[var(--color-text-muted)]">
            ABOUT 8BLOGGEN
          </Eyebrow>

          <h1 className="hero-display font-semibold text-[var(--color-ink)] [text-wrap:balance]">
            A living record of Gilgit&#x2011;Baltistan.
          </h1>

          <p className="editorial-lead text-[var(--color-text)] max-w-[65ch]">
            8bloggen is a regional reference for the history, places, culture, languages, food and people of Gilgit&#x2011;Baltistan &mdash; written by contributors, checked against sources, and kept open to read.
          </p>
        </header>

        {/* ------------------------------------------------------------- */}
        {/* 02. SECTION 01: WHY IT EXISTS                                 */}
        {/* ------------------------------------------------------------- */}
        <section aria-labelledby="why-it-exists-title" className="space-y-4">
          <div className="flex items-baseline gap-3">
            <span className="font-editorial text-[20px] tabular-nums text-[var(--color-text-muted)] select-none">
              01
            </span>
            <h2
              id="why-it-exists-title"
              className="section-h2 font-semibold text-[var(--color-ink)]"
            >
              Why it exists
            </h2>
          </div>

          <p className="text-[16px] sm:text-[17px] text-[var(--color-text)] leading-relaxed max-w-[68ch]">
            Knowledge about Gilgit&#x2011;Baltistan is scattered across books, historical gazetteers, scholarly papers, archives, oral histories and personal collections. Much of this knowledge is difficult to locate, out of print, or at risk of disappearing with older generations. 8bloggen gathers this regional heritage into a permanent, structured reference, ensuring sources remain visible and verifiable for readers, students and future researchers.
          </p>
        </section>

        <EditorialRule />

        {/* ------------------------------------------------------------- */}
        {/* 03. SECTION 02: WHAT WE DOCUMENT                              */}
        {/* ------------------------------------------------------------- */}
        <section aria-labelledby="what-we-document-title" className="space-y-6">
          <div className="flex items-baseline gap-3">
            <span className="font-editorial text-[20px] tabular-nums text-[var(--color-text-muted)] select-none">
              02
            </span>
            <h2
              id="what-we-document-title"
              className="section-h2 font-semibold text-[var(--color-ink)]"
            >
              What we document
            </h2>
          </div>

          <p className="text-[16px] sm:text-[17px] text-[var(--color-text)] leading-relaxed max-w-[68ch]">
            Every reference article in the catalog belongs to exactly one of six canonical categories. This structure preserves clarity and archival discipline across all regional topics.
          </p>

          {/* Numbered Editorial List */}
          <div className="border-t border-[var(--color-rule)] divide-y divide-[var(--color-rule)] pt-2">
            {CONTROLLED_TAXONOMY.map((cat) => (
              <Link
                key={cat.slug}
                to={`/category/${cat.slug}`}
                className="group flex flex-col sm:flex-row sm:items-baseline justify-between py-4 sm:py-5 px-1 hover:bg-[var(--color-paper-deep)]/40 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]"
              >
                <div className="flex items-baseline gap-4 sm:gap-6 min-w-0">
                  <span className="font-editorial text-[18px] sm:text-[20px] tabular-nums text-[var(--color-text-muted)] shrink-0 select-none">
                    {cat.num}
                  </span>
                  <div className="space-y-1 min-w-0">
                    <h3 className="tile-h3 font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-brand)] group-hover:underline underline-offset-4 transition-colors">
                      {cat.name}
                    </h3>
                    <p className="text-[14.5px] sm:text-[15px] text-[var(--color-text-muted)] line-clamp-1">
                      {cat.description}
                    </p>
                  </div>
                </div>

                <div className="mt-2 sm:mt-0 text-[14px] text-[var(--color-ink)] font-medium shrink-0 flex items-center gap-1 group-hover:text-[var(--color-brand)] transition-colors self-end sm:self-auto">
                  <span className="sr-only">Explore {cat.name} references</span>
                  <span aria-hidden="true">&rarr;</span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <EditorialRule />

        {/* ------------------------------------------------------------- */}
        {/* 04. SECTION 03: HOW THE REFERENCE WORKS                       */}
        {/* ------------------------------------------------------------- */}
        <section aria-labelledby="how-it-works-title" className="space-y-6">
          <div className="flex items-baseline gap-3">
            <span className="font-editorial text-[20px] tabular-nums text-[var(--color-text-muted)] select-none">
              03
            </span>
            <h2
              id="how-it-works-title"
              className="section-h2 font-semibold text-[var(--color-ink)]"
            >
              How the reference works
            </h2>
          </div>

          <p className="text-[16px] sm:text-[17px] text-[var(--color-text)] leading-relaxed max-w-[68ch]">
            Unlike informal writing platforms, reference documentation adheres to an editorial standard before publication.
          </p>

          <div className="space-y-6 pt-2">
            <div className="flex items-start gap-4 sm:gap-6 pb-6 border-b border-[var(--color-rule)]">
              <span className="font-editorial text-[20px] sm:text-[22px] tabular-nums text-[var(--color-text-muted)] select-none pt-0.5">
                01
              </span>
              <div className="space-y-1.5">
                <h3 className="tile-h3 font-semibold text-[var(--color-ink)]">
                  Document
                </h3>
                <p className="text-[15px] sm:text-[16px] text-[var(--color-text-muted)] leading-relaxed max-w-[62ch]">
                  A contributor writes about a subject using a clear, structured format &mdash; providing geographical context, chronology, or cultural significance.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 sm:gap-6 pb-6 border-b border-[var(--color-rule)]">
              <span className="font-editorial text-[20px] sm:text-[22px] tabular-nums text-[var(--color-text-muted)] select-none pt-0.5">
                02
              </span>
              <div className="space-y-1.5">
                <h3 className="tile-h3 font-semibold text-[var(--color-ink)]">
                  Source
                </h3>
                <p className="text-[15px] sm:text-[16px] text-[var(--color-text-muted)] leading-relaxed max-w-[62ch]">
                  Claims are backed by published works or recorded local testimony, and those sources stay visible on the article for readers to inspect.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 sm:gap-6">
              <span className="font-editorial text-[20px] sm:text-[22px] tabular-nums text-[var(--color-text-muted)] select-none pt-0.5">
                03
              </span>
              <div className="space-y-1.5">
                <h3 className="tile-h3 font-semibold text-[var(--color-ink)]">
                  Review
                </h3>
                <p className="text-[15px] sm:text-[16px] text-[var(--color-text-muted)] leading-relaxed max-w-[62ch]">
                  Submissions are checked and reviewed before publication. Oral and local testimony is reviewed by people, not only by automated checks.
                </p>
              </div>
            </div>
          </div>
        </section>

        <EditorialRule />

        {/* ------------------------------------------------------------- */}
        {/* 05. SECTION 04: REFERENCE ARTICLES AND COMMUNITY BLOGS        */}
        {/* ------------------------------------------------------------- */}
        <section aria-labelledby="articles-and-blogs-title" className="space-y-6">
          <div className="flex items-baseline gap-3">
            <span className="font-editorial text-[20px] tabular-nums text-[var(--color-text-muted)] select-none">
              04
            </span>
            <h2
              id="articles-and-blogs-title"
              className="section-h2 font-semibold text-[var(--color-ink)]"
            >
              Reference Articles and Community Blogs
            </h2>
          </div>

          <p className="text-[16px] sm:text-[17px] text-[var(--color-text)] leading-relaxed max-w-[68ch]">
            8bloggen maintains two distinct publishing areas to ensure archival rigor while keeping space for personal reflection.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-2">
            {/* Column 1: Reference Articles */}
            <div className="space-y-3 pb-6 md:pb-0 md:pr-8 border-b md:border-b-0 md:border-r border-[var(--color-rule)]">
              <span className="text-[13px] font-medium uppercase tracking-[0.12em] text-[var(--color-text-muted)] block">
                CONTROLLED CATALOG
              </span>
              <h3 className="tile-h3 font-semibold text-[var(--color-ink)]">
                Reference Articles
              </h3>
              <p className="text-[15px] sm:text-[16px] text-[var(--color-text-muted)] leading-relaxed">
                Sourced, reviewed entries intended to become part of the regional reference. Must adhere to citation standards and belong to one of the six categories.
              </p>
              <div className="pt-2">
                <Link
                  to="/search"
                  className="inline-flex items-center gap-1.5 text-[15px] font-medium text-[var(--color-ink)] hover:text-[var(--color-brand)] hover:underline transition-colors"
                >
                  <span>Browse the reference</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
              </div>
            </div>

            {/* Column 2: Community Blogs */}
            <div className="space-y-3 md:pl-2">
              <span className="text-[13px] font-medium uppercase tracking-[0.12em] text-[var(--color-oral)] block">
                COMMUNITY REGISTER
              </span>
              <h3 className="tile-h3 font-semibold text-[var(--color-ink)]">
                Community Blogs
              </h3>
              <p className="text-[15px] sm:text-[16px] text-[var(--color-text-muted)] leading-relaxed">
                Personal stories, travel writing, essays and perspectives from the community. Not reviewed as reference material.
              </p>
              <div className="pt-2">
                <Link
                  to="/blogs"
                  className="inline-flex items-center gap-1.5 text-[15px] font-medium text-[var(--color-ink)] hover:text-[var(--color-brand)] hover:underline transition-colors"
                >
                  <span>Browse Community Blogs</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        <EditorialRule />

        {/* ------------------------------------------------------------- */}
        {/* 06. SECTION 05: WHO CAN CONTRIBUTE                           */}
        {/* ------------------------------------------------------------- */}
        <section aria-labelledby="who-can-contribute-title" className="space-y-4">
          <div className="flex items-baseline gap-3">
            <span className="font-editorial text-[20px] tabular-nums text-[var(--color-text-muted)] select-none">
              05
            </span>
            <h2
              id="who-can-contribute-title"
              className="section-h2 font-semibold text-[var(--color-ink)]"
            >
              Who can contribute
            </h2>
          </div>

          <p className="text-[16px] sm:text-[17px] text-[var(--color-text)] leading-relaxed max-w-[68ch]">
            Contributions are welcomed from anyone with verified knowledge to preserve:
          </p>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6 text-[15px] sm:text-[16px] text-[var(--color-text)] font-medium pt-2">
            <li className="flex items-center gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-rule-strong)]" aria-hidden="true" />
              <span>Residents and community elders</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-rule-strong)]" aria-hidden="true" />
              <span>Historians and archivists</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-rule-strong)]" aria-hidden="true" />
              <span>Linguists and language researchers</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-rule-strong)]" aria-hidden="true" />
              <span>University students and scholars</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-rule-strong)]" aria-hidden="true" />
              <span>Local experts and cultural custodians</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-rule-strong)]" aria-hidden="true" />
              <span>Accredited cultural organizations</span>
            </li>
          </ul>
        </section>

        <EditorialRule />

        {/* ------------------------------------------------------------- */}
        {/* 07. CLOSING CALL TO ACTION                                    */}
        {/* ------------------------------------------------------------- */}
        <section aria-labelledby="about-cta-title" className="pt-4 space-y-5">
          <h2
            id="about-cta-title"
            className="section-h2 font-semibold text-[var(--color-ink)]"
          >
            Help document Gilgit&#x2011;Baltistan.
          </h2>

          <p className="text-[16px] sm:text-[17px] text-[var(--color-text-muted)] leading-relaxed max-w-[62ch]">
            Contribute a valley record, document a rare dialect, or record local traditions with sources others can verify.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-5 text-[15px]">
            <Link
              to="/workspace/articles/new"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-[6px] bg-[var(--color-brand)] hover:bg-[var(--color-brand-hover)] text-white font-medium transition-colors shadow-none"
            >
              <span>Contribute a reference</span>
              <span aria-hidden="true" className="ml-1.5">&rarr;</span>
            </Link>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 font-medium text-[var(--color-ink)] hover:text-[var(--color-brand)] hover:underline transition-colors py-2"
            >
              <span>Explore the reference</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
