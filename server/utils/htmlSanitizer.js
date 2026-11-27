// server/utils/htmlSanitizer.js

const sanitizeHtmlLib = require("sanitize-html");

/**
 * Server-side HTML Sanitizer for Reference Articles and Content
 * Powered by sanitize-html library with AST parsing.
 *
 * Ensures all HTML is strictly free from:
 * - <script> execution (and all contents inside)
 * - inline on* event handlers (onerror, onload, onclick, ontoggle, etc.)
 * - javascript: and vbscript: URIs in href/src
 * - dangerous execution tags (<object>, <embed>, <iframe>, <applet>, <base>, <meta>, <link>, <form>, <input>, <button>, <svg>, <math>, <details>)
 * - style tags and inline styles
 * - enforcing target="_blank" and rel="noopener noreferrer" on links
 * - enforcing loading="lazy" on images and constraining image attributes
 */

const ALLOWED_TAGS = [
  "p", "br", "h2", "h3", "h4", "h5", "h6",
  "strong", "b", "em", "i", "u", "s", "strike",
  "ul", "ol", "li", "blockquote",
  "a", "figure", "figcaption", "img",
  "span", "hr", "code", "pre", "div"
];

const ALLOWED_ATTRIBUTES = {
  a: ["href", "name", "target", "rel", "title"],
  img: [
    "src", "alt", "title", "width", "height", "loading",
    "class", "data-media-id", "data-caption", "data-credit"
  ],
  figure: ["class"],
  figcaption: ["class"],
  span: ["class"],
  div: ["class"],
  p: ["class"]
};

const SANITIZE_OPTIONS = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: ALLOWED_ATTRIBUTES,
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: {
    a: ["http", "https", "mailto"],
    img: ["http", "https"]
  },
  disallowedTagsModes: "discard",
  transformTags: {
    a: (tagName, attribs) => {
      let href = attribs.href ? attribs.href.trim() : "";
      // Strictly block javascript:, vbscript:, and data: URI protocol handlers
      if (/^\s*(javascript|vbscript|data\s*:)/i.test(href)) {
        href = "#";
      }

      const existingRel = attribs.rel || "";
      const relParts = new Set(existingRel.split(/\s+/).filter(Boolean));
      relParts.add("noopener");
      relParts.add("noreferrer");

      return {
        tagName: "a",
        attribs: {
          ...attribs,
          href: href || "#",
          target: "_blank",
          rel: Array.from(relParts).join(" ")
        }
      };
    },
    img: (tagName, attribs) => {
      let src = attribs.src ? attribs.src.trim() : "";
      if (/^\s*(javascript|vbscript|data\s*:)/i.test(src)) {
        return { tagName: "", attribs: {} };
      }

      return {
        tagName: "img",
        attribs: {
          ...attribs,
          src,
          loading: attribs.loading || "lazy"
        }
      };
    }
  }
};

function sanitizeHtml(dirtyHtml) {
  if (!dirtyHtml || typeof dirtyHtml !== "string") {
    return "";
  }
  return sanitizeHtmlLib(dirtyHtml, SANITIZE_OPTIONS);
}

module.exports = {
  sanitizeHtml,
  sanitizeArticleHTML: sanitizeHtml
};
