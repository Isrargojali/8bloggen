// client/src/utils/sanitizeHtml.js

import DOMPurify from 'dompurify';
import { resolveImageUrl } from './imageUrl';

/**
 * Client-side HTML Sanitizer for Reference Articles and Content
 *
 * Implements strict WCAG/HTML security rules:
 * - Allows only semantic typography and reference elements
 * - Enforces rel="noopener noreferrer" on external links
 * - Defaults loading="lazy" on images
 * - Completely strips script, style, iframe, object, embed, svg, math, form, inputs
 * - Strips all inline event handlers (onerror, onload, onclick, etc.)
 * - Blocks javascript: and data: URIs
 */

const SANITIZER_CONFIG = {
  ALLOWED_TAGS: [
    'p', 'br', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 's', 'strike',
    'ul', 'ol', 'li', 'blockquote', 'a', 'figure', 'figcaption', 'img',
    'span', 'hr', 'code', 'pre'
  ],
  ALLOWED_ATTR: [
    'href', 'title', 'target', 'rel',
    'src', 'alt', 'width', 'height', 'loading', 'class',
    'data-media-id', 'data-caption', 'data-credit'
  ],
  ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto|tel):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
  FORBID_TAGS: [
    'script', 'style', 'iframe', 'object', 'embed', 'svg', 'math',
    'form', 'input', 'button', 'textarea', 'audio', 'video'
  ],
  FORBID_ATTR: [
    'onerror', 'onload', 'onclick', 'onmouseover', 'ontoggle', 'onfocus',
    'onblur', 'onchange', 'onsubmit', 'onkeydown', 'onkeypress', 'onkeyup'
  ]
};

// Hook to enforce rel="noopener noreferrer" on external links and loading="lazy" on images
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    const href = node.getAttribute('href');
    if (href && (href.startsWith('http://') || href.startsWith('https://'))) {
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer');
    }
  }
  if (node.tagName === 'IMG') {
    if (!node.getAttribute('loading')) {
      node.setAttribute('loading', 'lazy');
    }
    const src = node.getAttribute('src');
    if (src) {
      const resolved = resolveImageUrl(src);
      if (resolved && resolved !== src) {
        node.setAttribute('src', resolved);
      }
    }
  }
});

export function sanitizeRichHtml(dirtyHtml) {
  if (!dirtyHtml || typeof dirtyHtml !== 'string') {
    return '';
  }
  return DOMPurify.sanitize(dirtyHtml, SANITIZER_CONFIG);
}

export default sanitizeRichHtml;
