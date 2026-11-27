// server/modules/aiAssistant/aiAssistant.service.js

/**
 * AI Writing Assistant service: an editor, not a ghostwriter.
 * Returns suggestions only; it never writes to Article or ArticleRevision.
 * Never logs user text - only userId, task, provider, token counts, latency and status.
 */

const { getAiConfig } = require("./aiAssistant.config");
const { AiGateway } = require("./aiGateway");
const { AI_TASKS, OUTPUT_TYPES, buildMessages } = require("./aiTasks");
const { runGuards, filterSourceFlags } = require("./aiGuards");
const { validateAssistRequest } = require("./aiAssistant.validator");
const aiUsageService = require("./aiUsage.service");
const { sanitizeArticleHTML } = require("../../utils/htmlSanitizer");

function serviceError(statusCode, message, details) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.details = details;
  return err;
}

function stripCodeFences(text) {
  return String(text || "")
    .replace(/^\s*```[a-zA-Z]*\s*/, "")
    .replace(/\s*```\s*$/, "")
    .trim();
}

function parseJsonOutput(text) {
  const cleaned = stripCodeFences(text);
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch (err) {
    return null;
  }
}

function invalidResponseError() {
  return serviceError(502, "The AI response could not be used. Please try again.", [
    { code: "AI_INVALID_RESPONSE" }
  ]);
}

function logAssist(entry) {
  console.info(
    JSON.stringify({
      event: "ai_assist",
      userId: entry.userId,
      task: entry.task,
      provider: entry.provider || null,
      promptTokens: entry.promptTokens ?? null,
      completionTokens: entry.completionTokens ?? null,
      latencyMs: entry.latencyMs ?? null,
      status: entry.status
    })
  );
}

class AiAssistantService {
  constructor() {
    this.gateway = new AiGateway();
  }

  /**
   * Replaces the gateway (tests inject a mocked httpPost; no network is used).
   */
  configureGateway(options = {}) {
    this.gateway = new AiGateway(options);
    return this.gateway;
  }

  isUsable(config) {
    return config.enabled && config.providers.length > 0;
  }

  async getStatus(user) {
    const config = getAiConfig();
    if (!this.isUsable(config)) {
      return { enabled: false };
    }
    const userId = user.id || user._id;
    const limit = await aiUsageService.resolveDailyLimit(userId, config);
    const used = await aiUsageService.getUsedToday(userId);
    return { enabled: true, remainingToday: Math.max(0, limit - used) };
  }

  shapeResult(taskName, input, rawText) {
    const task = AI_TASKS[taskName];

    if (task.output === OUTPUT_TYPES.TEXT || task.output === OUTPUT_TYPES.HTML) {
      const output = stripCodeFences(rawText);
      if (!output) throw invalidResponseError();
      const guard = runGuards(taskName, input.text, output);
      if (!guard.ok) return { guard };
      return {
        guard,
        result: task.output === OUTPUT_TYPES.HTML ? sanitizeArticleHTML(output) : output
      };
    }

    const parsed = parseJsonOutput(rawText);
    if (!parsed) throw invalidResponseError();

    if (taskName === "meta") {
      const meta = {
        title: typeof parsed.title === "string" ? parsed.title.trim() : "",
        summary: typeof parsed.summary === "string" ? parsed.summary.trim() : "",
        metaDescription: typeof parsed.metaDescription === "string" ? parsed.metaDescription.trim() : ""
      };
      if (!meta.title || !meta.metaDescription) throw invalidResponseError();
      const guard = runGuards(taskName, input.text, meta);
      if (!guard.ok) return { guard };
      return { guard, result: meta };
    }

    // source_check: flag only, never invent - keep only sentences copied from the input.
    if (!Array.isArray(parsed.flags)) throw invalidResponseError();
    const filtered = filterSourceFlags(input.text, parsed.flags);
    return { guard: { ok: true, violations: [] }, result: filtered };
  }

  async assist(user, body) {
    const config = getAiConfig();
    if (!config.enabled) {
      throw serviceError(404, "Not found.", null);
    }

    const input = validateAssistRequest(body, config);

    if (config.providers.length === 0) {
      throw serviceError(503, "AI assistant is not configured.", [{ code: "AI_NOT_CONFIGURED" }]);
    }

    const userId = String(user.id || user._id);
    const limit = await aiUsageService.resolveDailyLimit(userId, config);
    const quota = await aiUsageService.consume(userId, limit);

    if (!quota.allowed) {
      logAssist({ userId, task: input.task, status: "quota_exhausted" });
      throw serviceError(429, "Daily AI assistant limit reached. Please try again tomorrow.", [
        { code: "AI_DAILY_LIMIT_REACHED", limit: quota.limit, used: quota.used }
      ]);
    }

    const remainingToday = Math.max(0, quota.limit - quota.used);
    let completion;

    try {
      completion = await this.gateway.complete({
        providers: config.providers,
        messages: buildMessages(input.task, input.text, input.sources)
      });
    } catch (err) {
      await aiUsageService.refund(userId, quota.day);
      logAssist({ userId, task: input.task, status: "providers_unavailable" });
      throw serviceError(err.statusCode || 503, err.statusCode ? err.message : "AI service is temporarily unavailable.", err.details || [
        { code: "AI_PROVIDERS_UNAVAILABLE" }
      ]);
    }

    const logBase = {
      userId,
      task: input.task,
      provider: completion.provider,
      promptTokens: completion.promptTokens,
      completionTokens: completion.completionTokens,
      latencyMs: completion.latencyMs
    };

    let shaped;
    try {
      shaped = this.shapeResult(input.task, input, completion.text);
    } catch (err) {
      logAssist({ ...logBase, status: "invalid_response" });
      throw err;
    }

    if (!shaped.guard.ok) {
      logAssist({ ...logBase, status: "guard_rejected" });
      throw serviceError(422, "The suggestion was rejected because it changed facts or formatting rules.", [
        { code: "AI_GUARD_REJECTED" },
        ...shaped.guard.violations
      ]);
    }

    logAssist({ ...logBase, status: "ok" });

    return {
      task: input.task,
      result: shaped.result,
      provider: completion.provider,
      remainingToday
    };
  }
}

module.exports = new AiAssistantService();
