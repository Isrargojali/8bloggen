// client/src/components/common/SEO.jsx

import { useEffect } from "react";
import { SITE_CONFIG } from "../../config/site";

/**
 * Strips HTML tags and normalizes whitespace for meta descriptions.
 */
function sanitizeText(str) {
  if (!str) return "";
  return String(str)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Truncates text safely without cutting mid-word where possible.
 */
function truncateText(str, maxLength = 280) {
  const clean = sanitizeText(str);
  if (!clean) return "";
  if (clean.length <= maxLength) return clean;

  const truncated = clean.slice(0, maxLength);
  const lastSpace = truncated.lastIndexOf(" ");
  if (lastSpace > maxLength * 0.7) {
    return truncated.slice(0, lastSpace) + "...";
  }
  return truncated + "...";
}

/**
 * Safely serializes an object to JSON-LD string.
 * Strictly escapes '<' to '\u003c' to prevent script tag injection (</script>).
 */
function safeJsonLdString(obj) {
  if (!obj) return null;
  return JSON.stringify(obj).replace(/</g, "\\u003c");
}

/**
 * Lightweight, zero-dependency Technical SEO & JSON-LD manager for React SPA.
 * Enforces unified title formatting, OpenGraph, Twitter cards, and XSS safety.
 */
export default function SEO({
  title,
  description,
  canonicalUrl,
  ogType = "website",
  image,
  imageAlt,
  publishedTime,
  modifiedTime,
  author,
  noindex = false,
  robots,
  jsonLd
}) {
  useEffect(() => {
    // 1. Unified Title Convention
    let pageTitle = SITE_CONFIG.fullName;
    if (title) {
      const trimmed = title.trim();
      if (trimmed.endsWith(SITE_CONFIG.name) || trimmed.includes(SITE_CONFIG.name)) {
        pageTitle = trimmed;
      } else {
        pageTitle = `${trimmed} | ${SITE_CONFIG.name}`;
      }
    }
    document.title = pageTitle;

    // Helper to safely set or update meta tag
    const setMetaTag = (attribute, name, content) => {
      if (!content) return;
      let el = document.querySelector(`meta[${attribute}="${name}"]`);
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attribute, name);
        document.head.appendChild(el);
      }
      el.setAttribute("content", content);
    };

    // 2. Standard Meta Tags
    const metaDescription = truncateText(description) || SITE_CONFIG.defaultDescription;
    setMetaTag("name", "description", metaDescription);

    const robotsPolicy =
      robots ||
      (noindex
        ? "noindex, follow"
        : "index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1");
    setMetaTag("name", "robots", robotsPolicy);

    // 3. Open Graph Tags
    const effectiveImage = image || (ogType === "website" ? SITE_CONFIG.defaultOgImage : null);

    setMetaTag("property", "og:title", pageTitle);
    setMetaTag("property", "og:description", metaDescription);
    setMetaTag("property", "og:type", ogType);
    setMetaTag("property", "og:site_name", SITE_CONFIG.name);

    if (canonicalUrl && !noindex) {
      setMetaTag("property", "og:url", canonicalUrl);
    }

    if (effectiveImage) {
      setMetaTag("property", "og:image", effectiveImage);
      if (imageAlt) {
        setMetaTag("property", "og:image:alt", imageAlt);
      }
    }

    if (publishedTime) {
      setMetaTag("property", "article:published_time", new Date(publishedTime).toISOString());
    }
    if (modifiedTime) {
      setMetaTag("property", "article:modified_time", new Date(modifiedTime).toISOString());
    }
    if (author) {
      setMetaTag("property", "article:author", author);
    }

    // 4. Twitter / X Meta Tags
    setMetaTag("name", "twitter:card", effectiveImage ? "summary_large_image" : "summary");
    setMetaTag("name", "twitter:title", pageTitle);
    setMetaTag("name", "twitter:description", metaDescription);
    if (effectiveImage) {
      setMetaTag("name", "twitter:image", effectiveImage);
      if (imageAlt) {
        setMetaTag("name", "twitter:image:alt", imageAlt);
      }
    }

    // 5. Canonical Link
    let linkCanonical = document.querySelector("link[rel='canonical']");
    if (canonicalUrl && !noindex) {
      if (!linkCanonical) {
        linkCanonical = document.createElement("link");
        linkCanonical.setAttribute("rel", "canonical");
        document.head.appendChild(linkCanonical);
      }
      linkCanonical.setAttribute("href", canonicalUrl);
    } else if (linkCanonical && noindex) {
      linkCanonical.remove();
    }

    // 6. JSON-LD Structured Data
    let scriptJsonLd = document.getElementById("structured-data-jsonld");
    if (jsonLd) {
      if (!scriptJsonLd) {
        scriptJsonLd = document.createElement("script");
        scriptJsonLd.id = "structured-data-jsonld";
        scriptJsonLd.type = "application/ld+json";
        document.head.appendChild(scriptJsonLd);
      }
      scriptJsonLd.textContent = safeJsonLdString(jsonLd);
    } else if (scriptJsonLd) {
      scriptJsonLd.remove();
    }

    // Cleanup on unmount
    return () => {
      if (scriptJsonLd) scriptJsonLd.remove();
    };
  }, [
    title,
    description,
    canonicalUrl,
    ogType,
    image,
    imageAlt,
    publishedTime,
    modifiedTime,
    author,
    noindex,
    robots,
    jsonLd
  ]);

  return null;
}
