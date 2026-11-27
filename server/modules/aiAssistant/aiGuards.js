// server/modules/aiAssistant/aiGuards.js

/**
 * Output guards for the AI writing assistant.
 * Rejects outputs that introduce numbers/years absent from the input, that are
 * wildly out of proportion in length, or that contain disallowed markup.
 */

const { AI_TASKS, OUTPUT_TYPES } = require("./aiTasks");

const GUARD_CODES = Object.freeze({
  NEW_NUMBERS: "AI_GUARD_NEW_NUMBERS",
  LENGTH_OUT_OF_RANGE: "AI_GUARD_LENGTH_OUT_OF_RANGE",
  DISALLOWED_MARKUP: "AI_GUARD_DISALLOWED_MARKUP",
  FIELD_TOO_LONG: "AI_GUARD_FIELD_TOO_LONG"
});

// Output text length relative to input text length (tags stripped).
const LENGTH_RULES = Object.freeze({
  polish: { min: 0.5, max: 1.6 },
  format: { min: 0.6, max: 1.5 },
  outline: { min: 0, max: 1.2 }
});
const LENGTH_SLACK_CHARS = 40;

const META_FIELD_LIMITS = Object.freeze({ title: 120, summary: 400, metaDescription: 200 });

function stripTags(value) {
  return String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z0-9#]+;/gi, " ");
}

function plainText(value) {
  return stripTags(value).replace(/\s+/g, " ").trim();
}

function extractNumbers(value) {
  const matches = stripTags(value).match(/\d+(?:[.,]\d+)*/g) || [];
  return new Set(matches.map((n) => n.replace(/,/g, "")));
}

function findNewNumbers(input, output) {
  const inputNumbers = extractNumbers(input);
  return [...extractNumbers(output)].filter((n) => !inputNumbers.has(n));
}

function findTagNames(value) {
  const names = [];
  const pattern = /<\/?\s*([a-zA-Z][a-zA-Z0-9-]*)/g;
  let match;
  while ((match = pattern.exec(String(value || ""))) !== null) {
    names.push(match[1].toLowerCase());
  }
  return names;
}

function checkNumbers(input, output, violations) {
  const added = findNewNumbers(input, output);
  if (added.length > 0) {
    violations.push({
      code: GUARD_CODES.NEW_NUMBERS,
      message: "The suggestion introduced numbers or years that are not in your text."
    });
  }
}

function checkMarkup(output, allowedTags, violations) {
  const tags = findTagNames(output);
  const disallowed = tags.filter((tag) => !allowedTags.includes(tag));
  if (disallowed.length > 0) {
    violations.push({
      code: GUARD_CODES.DISALLOWED_MARKUP,
      message: "The suggestion contained markup that is not allowed."
    });
  }
}

function checkLength(taskName, input, output, violations) {
  const rule = LENGTH_RULES[taskName];
  if (!rule) return;
  const inputLength = plainText(input).length;
  const outputLength = plainText(output).length;
  const max = inputLength * rule.max + LENGTH_SLACK_CHARS;
  const min = inputLength * rule.min - LENGTH_SLACK_CHARS;
  if (outputLength > max || outputLength < min) {
    violations.push({
      code: GUARD_CODES.LENGTH_OUT_OF_RANGE,
      message: "The suggestion was out of proportion to your text."
    });
  }
}

/**
 * Runs all guards for a task.
 * @param {string} taskName
 * @param {string} input - the user's text
 * @param {string|Object} output - raw model output (string) or parsed JSON (meta)
 * @returns {{ ok: boolean, violations: Array<{code, message}> }}
 */
function runGuards(taskName, input, output) {
  const task = AI_TASKS[taskName];
  const violations = [];

  if (!task) {
    return { ok: false, violations: [{ code: "AI_GUARD_UNKNOWN_TASK", message: "Unknown task." }] };
  }

  if (task.output === OUTPUT_TYPES.TEXT) {
    checkMarkup(output, [], violations);
    checkNumbers(input, output, violations);
    checkLength(taskName, input, output, violations);
  } else if (task.output === OUTPUT_TYPES.HTML) {
    checkMarkup(output, task.allowedTags, violations);
    checkNumbers(input, output, violations);
    checkLength(taskName, input, output, violations);
  } else if (taskName === "meta") {
    const fields = Object.keys(META_FIELD_LIMITS).map((key) => output[key]);
    const combined = fields.join(" ");
    checkMarkup(combined, [], violations);
    checkNumbers(input, combined, violations);
    for (const [key, limit] of Object.entries(META_FIELD_LIMITS)) {
      if (String(output[key] || "").length > limit) {
        violations.push({ code: GUARD_CODES.FIELD_TOO_LONG, message: `The suggested ${key} is too long.` });
      }
    }
  }
  // source_check output is filtered in filterSourceFlags(): only verbatim input sentences survive.

  return { ok: violations.length === 0, violations };
}

/**
 * Keeps only flags whose sentence appears verbatim (whitespace-normalised) in the input.
 * The model can therefore only point at existing text, never invent new content.
 */
function filterSourceFlags(input, flags, { maxFlags = 50, maxReasonChars = 300 } = {}) {
  const haystack = plainText(input);
  const kept = [];
  let discarded = 0;

  for (const flag of Array.isArray(flags) ? flags : []) {
    const sentence = plainText(flag && flag.sentence);
    if (sentence.length < 3 || !haystack.includes(sentence)) {
      discarded += 1;
      continue;
    }
    if (kept.length >= maxFlags) break;
    kept.push({
      sentence,
      reason: plainText(flag.reason).slice(0, maxReasonChars)
    });
  }

  return { flags: kept, discarded };
}

module.exports = {
  GUARD_CODES,
  LENGTH_RULES,
  META_FIELD_LIMITS,
  runGuards,
  filterSourceFlags,
  findNewNumbers,
  findTagNames,
  plainText
};
