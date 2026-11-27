// client/src/features/aiAssistant/utils/wordDiff.js

/**
 * Small in-house word-level diff (LCS) for showing AI suggestions.
 * Returns segments: { type: "equal" | "added" | "removed", value: string }.
 * Consecutive words of the same type are merged into one segment.
 */

const MAX_CELLS = 4000000; // ~2000 x 2000 words; beyond this fall back to remove-all/add-all

export function tokenizeWords(text) {
  return String(text || "")
    .split(/\s+/)
    .filter(Boolean);
}

export function wordDiff(before, after) {
  const a = tokenizeWords(before);
  const b = tokenizeWords(after);
  const segments = [];

  const push = (type, value) => {
    const last = segments[segments.length - 1];
    if (last && last.type === type) {
      last.value += ` ${value}`;
    } else {
      segments.push({ type, value });
    }
  };

  if (a.length * b.length > MAX_CELLS) {
    a.forEach((word) => push("removed", word));
    b.forEach((word) => push("added", word));
    return segments;
  }

  // lcs[i][j] = length of the longest common subsequence of a[i..] and b[j..]
  const lcs = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      push("equal", a[i]);
      i += 1;
      j += 1;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      push("removed", a[i]);
      i += 1;
    } else {
      push("added", b[j]);
      j += 1;
    }
  }
  while (i < a.length) push("removed", a[i++]);
  while (j < b.length) push("added", b[j++]);

  return segments;
}

/**
 * Plain text of an HTML fragment, with block boundaries kept as spaces.
 */
export function htmlToPlainText(html) {
  const spaced = String(html || "").replace(/<\/(p|h2|h3|li|blockquote|ul|ol)>/gi, "$& ");
  if (typeof DOMParser === "undefined") {
    return spaced.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  }
  const doc = new DOMParser().parseFromString(spaced, "text/html");
  return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Converts plain-text output into editor content without ever interpreting it as HTML.
 * A single paragraph becomes a text node (keeps inline position); several become <p> blocks.
 */
export function plainTextToEditorContent(text) {
  const paragraphs = String(text || "")
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, " ").trim())
    .filter(Boolean);

  if (paragraphs.length <= 1) {
    return [{ type: "text", text: paragraphs[0] || "" }];
  }
  return paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("");
}
