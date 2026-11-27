// server/utils/seoMeta.js

const {
  SITE_NAME,
  SITE_FULL_NAME,
  CANONICAL_HOST,
  DEFAULT_DESCRIPTION,
  DEFAULT_OG_IMAGE,
  PUBLISHER,
  DEFAULT_ROBOTS
} = require("../config/site");

/**
 * Escapes characters for safe inclusion in HTML attribute and text content.
 * Neutralizes stored XSS payloads like '"><script>alert(1)</script>'.
 */
function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str).replace(/[&<>"']/g, (match) => {
    switch (match) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case "\"": return "&quot;";
      case "'": return "&#39;";
      default: return match;
    }
  });
}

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
 * Truncates text safely up to maxLength without cutting words where possible.
 */
function truncateDescription(str, maxLength = 280) {
  const clean = sanitizeText(str);
  if (!clean) return DEFAULT_DESCRIPTION;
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
 * Strictly escapes '<' to '\u003c' to prevent script breakout attacks (</script>).
 */
function safeJsonLdString(obj) {
  if (!obj) return null;
  return JSON.stringify(obj).replace(/</g, "\\u003c");
}

/**
 * Builds canonical URL from host and path, removing duplicate slashes.
 */
function buildCanonicalUrl(path = "", baseUrl = CANONICAL_HOST) {
  const base = (baseUrl || CANONICAL_HOST).replace(/\/+$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${cleanPath}`;
}

/**
 * Generates SEO data bundle for an Article.
 */
function buildArticleSeo(article, baseUrl = CANONICAL_HOST) {
  if (!article) return null;

  const rev = article.publishedRevisionId || article.revision || {};
  const rawTitle = rev.title || article.slug || "Reference Article";
  const title = `${rawTitle} | ${SITE_NAME}`;
  const rawDesc = article.seo?.metaDescription || rev.summary || rev.contentHTML || "";
  const description = truncateDescription(rawDesc, 260);
  const canonicalUrl = buildCanonicalUrl(`/articles/${article.slug}`, baseUrl);

  let imageUrl = null;
  let imageAlt = null;
  let imageWidth = null;
  let imageHeight = null;

  if (article.coverImage?.url) {
    imageUrl = article.coverImage.variants?.og?.url || article.coverImage.url;
    imageAlt = article.coverImage.altText || rawTitle;
    imageWidth = 1200;
    imageHeight = 630;
  }

  const bylineType = article.publicBylineType || "contributor";
  let authorObj;
  let authorName = "Editorial Contributor";

  if (bylineType === "organization" && article.organizationId) {
    const org = article.organizationId;
    authorName = org.name || "Accredited Organization";
    authorObj = {
      "@type": "Organization",
      "name": org.name,
      "url": buildCanonicalUrl(`/organizations/${org.slug || ""}`, baseUrl)
    };
  } else if (article.contributorId) {
    const contrib = article.contributorId;
    authorName = contrib.name || "Contributor";
    authorObj = {
      "@type": "Person",
      "name": contrib.name,
      "url": buildCanonicalUrl(`/contributors/${contrib.slug || contrib._id || ""}`, baseUrl)
    };
  } else {
    authorObj = {
      "@type": "Person",
      "name": authorName
    };
  }

  const category = article.categoryId || {};
  const categoryName = category.name || "Reference";
  const categorySlug = category.slug || "places";

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "headline": rawTitle,
        "description": description,
        "datePublished": article.publishedAt || article.createdAt,
        "dateModified": article.lastPublicUpdateAt || article.updatedAt || article.publishedAt,
        "mainEntityOfPage": {
          "@type": "WebPage",
          "@id": canonicalUrl
        },
        "author": authorObj,
        "publisher": {
          "@type": "Organization",
          "name": PUBLISHER.name,
          "url": PUBLISHER.url,
          "logo": {
            "@type": "ImageObject",
            "url": PUBLISHER.logo
          }
        },
        ...(imageUrl ? { "image": imageUrl } : {})
      },
      {
        "@type": "BreadcrumbList",
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "Reference Home",
            "item": buildCanonicalUrl("/", baseUrl)
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": categoryName,
            "item": buildCanonicalUrl(`/category/${categorySlug}`, baseUrl)
          },
          {
            "@type": "ListItem",
            "position": 3,
            "name": rawTitle,
            "item": canonicalUrl
          }
        ]
      }
    ]
  };

  return {
    title,
    rawTitle,
    description,
    canonicalUrl,
    ogType: "article",
    imageUrl,
    imageAlt,
    imageWidth,
    imageHeight,
    publishedTime: article.publishedAt || article.createdAt,
    modifiedTime: article.lastPublicUpdateAt || article.updatedAt,
    authorName,
    noindex: false,
    robots: DEFAULT_ROBOTS,
    jsonLd
  };
}

/**
 * Generates SEO data bundle for a Category Archive.
 */
function buildCategorySeo(category, page = 1, baseUrl = CANONICAL_HOST) {
  const catName = category?.name || "Category Archive";
  const slug = category?.slug || "";
  const title = `${catName} | Gilgit-Baltistan Reference | ${SITE_NAME}`;
  const description = truncateDescription(
    category?.description || `Explore verified reference articles on ${catName} in Gilgit-Baltistan.`
  );
  const path = page > 1 ? `/category/${slug}?page=${page}` : `/category/${slug}`;
  const canonicalUrl = buildCanonicalUrl(path, baseUrl);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Reference Home",
        "item": buildCanonicalUrl("/", baseUrl)
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": catName,
        "item": buildCanonicalUrl(`/category/${slug}`, baseUrl)
      }
    ]
  };

  return {
    title,
    rawTitle: catName,
    description,
    canonicalUrl,
    ogType: "website",
    imageUrl: DEFAULT_OG_IMAGE,
    noindex: false,
    robots: DEFAULT_ROBOTS,
    jsonLd
  };
}

/**
 * Generates SEO data bundle for an Organization Profile.
 */
function buildOrganizationSeo(org, baseUrl = CANONICAL_HOST) {
  const orgName = org?.name || "Organization Profile";
  const title = `${orgName} | ${SITE_NAME}`;
  const description = truncateDescription(
    org?.description || `Explore verified reference publications by ${orgName} on 8bloggen.`
  );
  const canonicalUrl = buildCanonicalUrl(`/organizations/${org?.slug || ""}`, baseUrl);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "name": orgName,
        "description": description,
        "url": org?.website || canonicalUrl,
        ...(org?.logo ? { "logo": org.logo } : {}),
        ...(org?.location ? { "address": org.location } : {})
      },
      {
        "@type": "BreadcrumbList",
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "Reference Home",
            "item": buildCanonicalUrl("/", baseUrl)
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": orgName,
            "item": canonicalUrl
          }
        ]
      }
    ]
  };

  return {
    title,
    rawTitle: orgName,
    description,
    canonicalUrl,
    ogType: "profile",
    imageUrl: org?.logo || DEFAULT_OG_IMAGE,
    noindex: false,
    robots: DEFAULT_ROBOTS,
    jsonLd
  };
}

/**
 * Generates SEO data bundle for a Contributor Profile.
 */
function buildContributorSeo(user, baseUrl = CANONICAL_HOST) {
  const name = user?.name || "Contributor";
  const title = `${name} | ${SITE_NAME}`;
  const description = truncateDescription(
    user?.bio || `Explore reference articles documented by ${name} on 8bloggen.`
  );
  const canonicalUrl = buildCanonicalUrl(`/contributors/${user?.slug || user?._id || ""}`, baseUrl);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "name": name,
        "description": description,
        "url": canonicalUrl,
        ...(user?.avatar ? { "image": user.avatar } : {}),
        ...(user?.location ? { "homeLocation": user.location } : {})
      },
      {
        "@type": "BreadcrumbList",
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "Reference Home",
            "item": buildCanonicalUrl("/", baseUrl)
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": name,
            "item": canonicalUrl
          }
        ]
      }
    ]
  };

  return {
    title,
    rawTitle: name,
    description,
    canonicalUrl,
    ogType: "profile",
    imageUrl: user?.avatar || DEFAULT_OG_IMAGE,
    noindex: false,
    robots: DEFAULT_ROBOTS,
    jsonLd
  };
}

/**
 * Generates SEO data bundle for Homepage.
 */
function buildHomepageSeo(baseUrl = CANONICAL_HOST) {
  const canonicalUrl = buildCanonicalUrl("/", baseUrl);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "name": SITE_NAME,
        "alternateName": SITE_FULL_NAME,
        "url": canonicalUrl,
        "description": DEFAULT_DESCRIPTION,
        "potentialAction": {
          "@type": "SearchAction",
          "target": `${canonicalUrl}search?q={search_term_string}`,
          "query-input": "required name=search_term_string"
        }
      },
      {
        "@type": "Organization",
        "name": PUBLISHER.name,
        "url": PUBLISHER.url,
        "logo": PUBLISHER.logo
      }
    ]
  };

  return {
    title: SITE_FULL_NAME,
    rawTitle: SITE_FULL_NAME,
    description: DEFAULT_DESCRIPTION,
    canonicalUrl,
    ogType: "website",
    imageUrl: DEFAULT_OG_IMAGE,
    noindex: false,
    robots: DEFAULT_ROBOTS,
    jsonLd
  };
}

/**
 * Renders complete HTML head tags string for the given SEO bundle.
 * All dynamic attributes are strictly HTML-escaped.
 */
function renderMetaTags(seoData) {
  if (!seoData) return "";

  const lines = [];

  // Title
  lines.push(`<title>${escapeHtml(seoData.title)}</title>`);

  // Description
  lines.push(`<meta name="description" content="${escapeHtml(seoData.description)}">`);

  // Robots
  const robotsPolicy = seoData.robots || (seoData.noindex ? "noindex, follow" : DEFAULT_ROBOTS);
  lines.push(`<meta name="robots" content="${escapeHtml(robotsPolicy)}">`);

  // Canonical (omitted if noindex)
  if (seoData.canonicalUrl && !seoData.noindex) {
    lines.push(`<link rel="canonical" href="${escapeHtml(seoData.canonicalUrl)}">`);
  }

  // Open Graph
  lines.push(`<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}">`);
  lines.push(`<meta property="og:type" content="${escapeHtml(seoData.ogType || 'website')}">`);
  lines.push(`<meta property="og:title" content="${escapeHtml(seoData.title)}">`);
  lines.push(`<meta property="og:description" content="${escapeHtml(seoData.description)}">`);
  if (seoData.canonicalUrl && !seoData.noindex) {
    lines.push(`<meta property="og:url" content="${escapeHtml(seoData.canonicalUrl)}">`);
  }
  if (seoData.imageUrl) {
    lines.push(`<meta property="og:image" content="${escapeHtml(seoData.imageUrl)}">`);
    if (seoData.imageWidth) {
      lines.push(`<meta property="og:image:width" content="${escapeHtml(seoData.imageWidth)}">`);
    }
    if (seoData.imageHeight) {
      lines.push(`<meta property="og:image:height" content="${escapeHtml(seoData.imageHeight)}">`);
    }
    if (seoData.imageAlt) {
      lines.push(`<meta property="og:image:alt" content="${escapeHtml(seoData.imageAlt)}">`);
    }
  }
  if (seoData.publishedTime) {
    lines.push(`<meta property="article:published_time" content="${escapeHtml(new Date(seoData.publishedTime).toISOString())}">`);
  }
  if (seoData.modifiedTime) {
    lines.push(`<meta property="article:modified_time" content="${escapeHtml(new Date(seoData.modifiedTime).toISOString())}">`);
  }
  if (seoData.authorName) {
    lines.push(`<meta property="article:author" content="${escapeHtml(seoData.authorName)}">`);
  }

  // Twitter
  const cardType = seoData.imageUrl ? "summary_large_image" : "summary";
  lines.push(`<meta name="twitter:card" content="${cardType}">`);
  lines.push(`<meta name="twitter:title" content="${escapeHtml(seoData.title)}">`);
  lines.push(`<meta name="twitter:description" content="${escapeHtml(seoData.description)}">`);
  if (seoData.imageUrl) {
    lines.push(`<meta name="twitter:image" content="${escapeHtml(seoData.imageUrl)}">`);
    if (seoData.imageAlt) {
      lines.push(`<meta name="twitter:image:alt" content="${escapeHtml(seoData.imageAlt)}">`);
    }
  }

  // JSON-LD Structured Data
  if (seoData.jsonLd) {
    const serializedJsonLd = safeJsonLdString(seoData.jsonLd);
    if (serializedJsonLd) {
      lines.push(`<script type="application/ld+json" id="structured-data-jsonld">${serializedJsonLd}</script>`);
    }
  }

  return lines.join("\n    ");
}

/**
 * Injects rendered metadata into an HTML document template (e.g. index.html).
 * Replaces existing <title> tag and appends tags inside <head>.
 */
function injectMetaIntoHtml(htmlTemplate, seoData) {
  if (!htmlTemplate || !seoData) return htmlTemplate;

  const renderedTags = renderMetaTags(seoData);

  // Replace existing <title>...</title> if present
  let modifiedHtml = htmlTemplate.replace(/<title>[^<]*<\/title>/i, "");

  // Insert before </head>
  if (modifiedHtml.includes("</head>")) {
    modifiedHtml = modifiedHtml.replace("</head>", `    ${renderedTags}\n  </head>`);
  } else {
    modifiedHtml = `${renderedTags}\n${modifiedHtml}`;
  }

  return modifiedHtml;
}

module.exports = {
  escapeHtml,
  sanitizeText,
  truncateDescription,
  safeJsonLdString,
  buildCanonicalUrl,
  buildArticleSeo,
  buildCategorySeo,
  buildOrganizationSeo,
  buildContributorSeo,
  buildHomepageSeo,
  renderMetaTags,
  injectMetaIntoHtml
};
