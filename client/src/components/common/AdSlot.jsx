// client/src/components/common/AdSlot.jsx

import React, { useState, useEffect, useRef } from "react";
import { fetchPublicAd, recordImpression } from "../../features/advertising/api/adsApi";
import { FaExternalLinkAlt } from "react-icons/fa";

export default function AdSlot({
  placement,
  category,
  articleId,
  className = ""
}) {
  const [ad, setAd] = useState(null);
  const [loading, setLoading] = useState(true);
  const impressionRecorded = useRef(false);

  useEffect(() => {
    let isMounted = true;

    async function loadAd() {
      try {
        setLoading(true);
        const data = await fetchPublicAd({ placement, category, articleId });
        if (isMounted && data && data.ad) {
          setAd(data.ad);
        } else if (isMounted) {
          setAd(null);
        }
      } catch {
        if (isMounted) setAd(null);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    if (placement) {
      loadAd();
    } else {
      setLoading(false);
    }

    return () => {
      isMounted = false;
    };
  }, [placement, category, articleId]);

  // Record impression once ad is present and rendered
  useEffect(() => {
    if (ad && ad.creativeId && !impressionRecorded.current) {
      impressionRecorded.current = true;
      recordImpression(ad.creativeId, {
        placement: ad.placement || placement,
        articleId,
        categoryId: category
      });
    }
  }, [ad, placement, articleId, category]);

  // Clean collapse: If loading or no ad available, collapse completely without empty borders
  if (loading || !ad) {
    return null;
  }

  const disclosure = ad.disclosureLabel || "Advertisement";
  const clickUrl = ad.clickUrl || `/api/public/ads/${ad.creativeId}/click`;

  return (
    <aside
      aria-label={disclosure}
      className={`my-8 overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-b from-slate-50/70 to-white shadow-2xs transition hover:border-slate-300 ${className}`}
    >
      {/* Top Disclosure Header */}
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/90 px-4 py-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-500">
        <span className="font-semibold text-slate-600">{disclosure}</span>
        <span className="text-[9px] text-slate-400">8bloggen Partner</span>
      </div>

      <a
        href={clickUrl}
        target="_blank"
        rel="sponsored noopener noreferrer"
        className="group block p-4 sm:p-5 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:ring-offset-2"
        aria-label={`${disclosure}: ${ad.headline}`}
      >
        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
          {/* Creative Media if present */}
          {ad.media?.url && (
            <div className="w-full sm:w-48 sm:h-28 shrink-0 overflow-hidden rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center">
              <img
                src={ad.media.url}
                alt={ad.altText || ad.headline}
                loading="lazy"
                width={ad.media.width || undefined}
                height={ad.media.height || undefined}
                className="w-full h-full object-cover transition duration-300 group-hover:scale-102"
              />
            </div>
          )}

          {/* Creative Content */}
          <div className="flex-1 min-w-0 space-y-1.5 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <h4 className="font-serif text-base sm:text-lg font-bold text-[#152033] group-hover:text-blue-700 transition leading-snug">
                {ad.headline}
              </h4>
              <FaExternalLinkAlt className="text-[10px] text-slate-400 group-hover:text-blue-600 transition shrink-0" />
            </div>

            {ad.body && (
              <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                {ad.body}
              </p>
            )}

            <span className="inline-block pt-1 text-[11px] font-semibold text-blue-700 group-hover:underline">
              Learn more &rarr;
            </span>
          </div>
        </div>
      </a>
    </aside>
  );
}
