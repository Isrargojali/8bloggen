// server/modules/aiAssistant/aiGateway.js

/**
 * Provider gateway for OpenAI-compatible chat-completions endpoints.
 *
 * Tries providers in order. A provider that answers 429, 5xx or times out is
 * cooled down (skipped) for cooldownMs and the next provider is tried. Other
 * failures move on to the next provider without a cooldown.
 *
 * The HTTP function is injectable so tests never touch the network.
 * Request/response bodies are never logged or attached to thrown errors.
 */

const axios = require("axios");
const { PROVIDER_TIMEOUT_MS, PROVIDER_COOLDOWN_MS } = require("./aiAssistant.config");

const TIMEOUT_ERROR_CODES = new Set(["ECONNABORTED", "ETIMEDOUT", "ESOCKETTIMEDOUT", "ERR_CANCELED"]);

function defaultHttpPost(url, body, options) {
  return axios.post(url, body, options);
}

function isRetryableFailure(err) {
  const status = err && err.response && err.response.status;
  if (status === 429 || (typeof status === "number" && status >= 500)) {
    return true;
  }
  return Boolean(err && (TIMEOUT_ERROR_CODES.has(err.code) || err.name === "CanceledError"));
}

function makeError(statusCode, message, details) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.details = details;
  return err;
}

class AiGateway {
  constructor({
    httpPost = defaultHttpPost,
    timeoutMs = PROVIDER_TIMEOUT_MS,
    cooldownMs = PROVIDER_COOLDOWN_MS,
    now = Date.now
  } = {}) {
    this.httpPost = httpPost;
    this.timeoutMs = timeoutMs;
    this.cooldownMs = cooldownMs;
    this.now = now;
    this.cooldowns = new Map();
  }

  isCoolingDown(providerName) {
    const until = this.cooldowns.get(providerName);
    return typeof until === "number" && until > this.now();
  }

  resetCooldowns() {
    this.cooldowns.clear();
  }

  callProvider(provider, messages, temperature) {
    const controller = new AbortController();
    let timer = null;

    const timeout = new Promise((resolve, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        const err = new Error("AI provider request timed out.");
        err.code = "ETIMEDOUT";
        reject(err);
      }, this.timeoutMs);
    });

    const request = Promise.resolve().then(() =>
      this.httpPost(
        `${provider.baseUrl}/chat/completions`,
        { model: provider.model, messages, temperature, stream: false },
        {
          headers: {
            Authorization: `Bearer ${provider.apiKey}`,
            "Content-Type": "application/json"
          },
          timeout: this.timeoutMs,
          signal: controller.signal
        }
      )
    );

    return Promise.race([request, timeout]).finally(() => clearTimeout(timer));
  }

  /**
   * @param {Object} params
   * @param {Array} params.providers - from resolveProviders()
   * @param {Array} params.messages - chat messages
   * @returns {Promise<{text, provider, model, promptTokens, completionTokens, latencyMs, attempts}>}
   */
  async complete({ providers, messages, temperature = 0.2 }) {
    if (!Array.isArray(providers) || providers.length === 0) {
      throw makeError(503, "AI assistant is not configured.", [{ code: "AI_NOT_CONFIGURED" }]);
    }

    const attempts = [];

    for (const provider of providers) {
      if (this.isCoolingDown(provider.name)) {
        attempts.push({ provider: provider.name, outcome: "skipped_cooldown" });
        continue;
      }

      const startedAt = this.now();
      try {
        const response = await this.callProvider(provider, messages, temperature);
        const data = (response && response.data) || {};
        const content = data.choices && data.choices[0] && data.choices[0].message
          ? data.choices[0].message.content
          : null;

        if (typeof content !== "string" || !content.trim()) {
          attempts.push({ provider: provider.name, outcome: "empty_response" });
          continue;
        }

        const usage = data.usage || {};
        return {
          text: content.trim(),
          provider: provider.name,
          model: provider.model,
          promptTokens: typeof usage.prompt_tokens === "number" ? usage.prompt_tokens : null,
          completionTokens: typeof usage.completion_tokens === "number" ? usage.completion_tokens : null,
          latencyMs: this.now() - startedAt,
          attempts
        };
      } catch (err) {
        const retryable = isRetryableFailure(err);
        if (retryable) {
          this.cooldowns.set(provider.name, this.now() + this.cooldownMs);
        }
        attempts.push({
          provider: provider.name,
          outcome: retryable ? "cooldown_started" : "failed",
          status: (err && err.response && err.response.status) || (err && err.code) || null
        });
      }
    }

    const err = makeError(503, "AI service is temporarily unavailable. Please try again later.", [
      { code: "AI_PROVIDERS_UNAVAILABLE" }
    ]);
    err.attempts = attempts;
    throw err;
  }
}

module.exports = {
  AiGateway,
  isRetryableFailure,
  defaultHttpPost
};
