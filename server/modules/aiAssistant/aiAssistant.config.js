// server/modules/aiAssistant/aiAssistant.config.js

/**
 * AI Writing Assistant - provider and limit configuration.
 *
 * Parsed from environment variables on every call (same manual parsing style as
 * server/config/env.js) so the feature flag can be toggled without code changes.
 * The assistant is OFF unless AI_ASSISTANT_ENABLED is exactly "true".
 */

const PROVIDER_DEFAULTS = Object.freeze({
  gemini: Object.freeze({
    apiKeyVar: "GEMINI_API_KEY",
    baseUrlVar: "GEMINI_BASE_URL",
    modelVar: "GEMINI_MODEL",
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    defaultModel: "gemini-3.5-flash-lite"
  }),
  groq: Object.freeze({
    apiKeyVar: "GROQ_API_KEY",
    baseUrlVar: "GROQ_BASE_URL",
    modelVar: "GROQ_MODEL",
    defaultBaseUrl: "https://api.groq.com/openai/v1",
    defaultModel: "openai/gpt-oss-120b"
  })
});

const DEFAULT_PROVIDER_ORDER = "gemini,groq";
const DEFAULT_MAX_INPUT_CHARS = 4000;
const DEFAULT_DAILY_LIMIT_FREE = 10;
const DEFAULT_DAILY_LIMIT_PAID = 50;

// Fixed operational constants (not env-driven)
const PROVIDER_TIMEOUT_MS = 20000;
const PROVIDER_COOLDOWN_MS = 60000;
const PER_MINUTE_LIMIT = 6;

function readString(rawEnv, name) {
  const value = rawEnv[name];
  return typeof value === "string" ? value.trim() : "";
}

function parseNonNegativeInt(value, fallback) {
  const parsed = parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function parsePositiveInt(value, fallback) {
  const parsed = parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function isAssistantEnabled(rawEnv = process.env) {
  return rawEnv.AI_ASSISTANT_ENABLED === "true";
}

/**
 * Builds the ordered list of providers that have an API key configured.
 * Unknown names in AI_PROVIDER_ORDER and providers without keys are skipped.
 */
function resolveProviders(rawEnv = process.env) {
  const order = (readString(rawEnv, "AI_PROVIDER_ORDER") || DEFAULT_PROVIDER_ORDER)
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);

  const seen = new Set();
  const providers = [];

  for (const name of order) {
    const defaults = PROVIDER_DEFAULTS[name];
    if (!defaults || seen.has(name)) continue;
    seen.add(name);

    const apiKey = readString(rawEnv, defaults.apiKeyVar);
    if (!apiKey) continue;

    providers.push({
      name,
      apiKey,
      baseUrl: (readString(rawEnv, defaults.baseUrlVar) || defaults.defaultBaseUrl).replace(/\/+$/, ""),
      model: readString(rawEnv, defaults.modelVar) || defaults.defaultModel
    });
  }

  return providers;
}

function getAiConfig(rawEnv = process.env) {
  return {
    enabled: isAssistantEnabled(rawEnv),
    providers: resolveProviders(rawEnv),
    maxInputChars: parsePositiveInt(rawEnv.AI_MAX_INPUT_CHARS, DEFAULT_MAX_INPUT_CHARS),
    dailyLimitFree: parseNonNegativeInt(rawEnv.AI_DAILY_LIMIT_FREE, DEFAULT_DAILY_LIMIT_FREE),
    dailyLimitPaid: parseNonNegativeInt(rawEnv.AI_DAILY_LIMIT_PAID, DEFAULT_DAILY_LIMIT_PAID),
    timeoutMs: PROVIDER_TIMEOUT_MS,
    cooldownMs: PROVIDER_COOLDOWN_MS,
    perMinuteLimit: PER_MINUTE_LIMIT
  };
}

module.exports = {
  getAiConfig,
  isAssistantEnabled,
  resolveProviders,
  PROVIDER_DEFAULTS,
  PROVIDER_TIMEOUT_MS,
  PROVIDER_COOLDOWN_MS,
  PER_MINUTE_LIMIT
};
