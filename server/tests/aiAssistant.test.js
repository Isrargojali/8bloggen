// server/tests/aiAssistant.test.js
// AI writing assistant: mocked providers only, no network, no database.

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-key-for-8bloggen-security-testing";
// Explicit values so nothing from a local server/.env is used (dotenv never overrides set vars).
process.env.AI_ASSISTANT_ENABLED = "false";
process.env.AI_PROVIDER_ORDER = "gemini,groq";
process.env.GEMINI_API_KEY = "test-gemini-key";
process.env.GEMINI_BASE_URL = "https://gemini.invalid/v1";
process.env.GEMINI_MODEL = "test-gemini-model";
process.env.GROQ_API_KEY = "test-groq-key";
process.env.GROQ_BASE_URL = "https://groq.invalid/v1";
process.env.GROQ_MODEL = "test-groq-model";
process.env.AI_MAX_INPUT_CHARS = "4000";
process.env.AI_DAILY_LIMIT_FREE = "10";
process.env.AI_DAILY_LIMIT_PAID = "50";

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../index");
const AiUsage = require("../models/AiUsage");
const quotaService = require("../modules/quota/quota.service");
const aiAssistantService = require("../modules/aiAssistant/aiAssistant.service");

const USER_ID = "507f1f77bcf86cd799439011";
const writerToken = jwt.sign(
  { id: USER_ID, email: "writer@example.com", role: "writer", isAdmin: false },
  process.env.JWT_SECRET
);

const INPUT_TEXT = "The valley is beautiful in spring and many visitors come to see the orchards.";

function okResponse(content) {
  return {
    data: {
      choices: [{ message: { content } }],
      usage: { prompt_tokens: 42, completion_tokens: 17 }
    }
  };
}

function httpError(status) {
  const err = new Error(`HTTP ${status}`);
  err.response = { status };
  return err;
}

const original = {
  findOneAndUpdate: AiUsage.findOneAndUpdate,
  findOne: AiUsage.findOne,
  updateOne: AiUsage.updateOne,
  getSubscription: quotaService.getSubscription,
  consoleInfo: console.info
};

let calls;
let logs;

function useProviders(handlers, gatewayOptions = {}) {
  aiAssistantService.configureGateway({
    ...gatewayOptions,
    httpPost: async (url, body, options) => {
      const provider = url.includes("gemini") ? "gemini" : "groq";
      calls.providers.push(provider);
      assert.ok(options.headers.Authorization.startsWith("Bearer test-"), "only fake keys are used");
      return handlers[provider](body);
    }
  });
}

function assist(body) {
  return request(app).post("/api/ai/assist").set("Authorization", `Bearer ${writerToken}`).send(body);
}

describe("AI Writing Assistant", () => {
  beforeEach(() => {
    calls = { providers: [], usage: 0, refunds: 0, subscription: 0 };
    logs = [];
    process.env.AI_ASSISTANT_ENABLED = "true";

    AiUsage.findOneAndUpdate = async () => {
      calls.usage += 1;
      return { count: 3 };
    };
    AiUsage.findOne = async () => {
      calls.usage += 1;
      return { count: 3 };
    };
    AiUsage.updateOne = async () => {
      calls.refunds += 1;
      return { modifiedCount: 1 };
    };
    quotaService.getSubscription = async () => {
      calls.subscription += 1;
      return { plan: { price: 0, limits: { publishedArticles: 1 } } };
    };
    console.info = (line) => logs.push(String(line));

    useProviders({
      gemini: async () => okResponse("unused"),
      groq: async () => okResponse("unused")
    });
  });

  afterEach(() => {
    AiUsage.findOneAndUpdate = original.findOneAndUpdate;
    AiUsage.findOne = original.findOne;
    AiUsage.updateOne = original.updateOne;
    quotaService.getSubscription = original.getSubscription;
    console.info = original.consoleInfo;
    process.env.AI_ASSISTANT_ENABLED = "false";
  });

  it("GET /status when off returns only {enabled:false} and does nothing else", async () => {
    process.env.AI_ASSISTANT_ENABLED = "false";
    const res = await request(app).get("/api/ai/status");

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, { enabled: false });
    assert.strictEqual(calls.usage, 0);
    assert.strictEqual(calls.subscription, 0);
  });

  it("POST /assist when off returns 404 and does nothing else", async () => {
    process.env.AI_ASSISTANT_ENABLED = "false";
    const res = await assist({ task: "polish", text: INPUT_TEXT });

    assert.strictEqual(res.status, 404);
    assert.strictEqual(calls.providers.length, 0);
    assert.strictEqual(calls.usage, 0);
    assert.strictEqual(calls.subscription, 0);
  });

  it("GET /status when on returns remainingToday from the free daily limit", async () => {
    const res = await request(app).get("/api/ai/status").set("Authorization", `Bearer ${writerToken}`);

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, { enabled: true, remainingToday: 7 });
  });

  it("POST /assist requires authentication when on", async () => {
    const res = await request(app).post("/api/ai/assist").send({ task: "polish", text: INPUT_TEXT });
    assert.strictEqual(res.status, 401);
  });

  it("falls back to Groq when Gemini returns 429, then skips Gemini during its cooldown", async () => {
    const polished = "The valley is beautiful in spring, and many visitors come to see the orchards.";
    useProviders({
      gemini: async () => {
        throw httpError(429);
      },
      groq: async () => okResponse(polished)
    });

    const first = await assist({ task: "polish", text: INPUT_TEXT });
    assert.strictEqual(first.status, 200);
    assert.strictEqual(first.body.provider, "groq");
    assert.strictEqual(first.body.result, polished);
    assert.strictEqual(first.body.remainingToday, 7);
    assert.deepStrictEqual(calls.providers, ["gemini", "groq"]);

    const second = await assist({ task: "polish", text: INPUT_TEXT });
    assert.strictEqual(second.status, 200);
    assert.deepStrictEqual(calls.providers, ["gemini", "groq", "groq"], "gemini is cooling down");

    // Logs carry metadata only, never the user's text or the suggestion.
    const okLogs = logs.filter((line) => line.includes('"status":"ok"'));
    assert.strictEqual(okLogs.length, 2);
    for (const line of logs) {
      assert.ok(!line.includes("valley"), "article text must never be logged");
    }
    const entry = JSON.parse(okLogs[0]);
    assert.deepStrictEqual(Object.keys(entry).sort(), [
      "completionTokens", "event", "latencyMs", "promptTokens", "provider", "status", "task", "userId"
    ]);
  });

  it("falls back to Groq when Gemini times out", async () => {
    useProviders(
      {
        gemini: () => new Promise(() => {}), // never answers
        groq: async () => okResponse("The valley is beautiful in spring, and many visitors come to see the orchards.")
      },
      { timeoutMs: 30 }
    );

    const res = await assist({ task: "polish", text: INPUT_TEXT });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.provider, "groq");
    assert.deepStrictEqual(calls.providers, ["gemini", "groq"]);
  });

  it("returns 503 and refunds the quota when every provider fails", async () => {
    useProviders({
      gemini: async () => {
        throw httpError(500);
      },
      groq: async () => {
        throw httpError(503);
      }
    });

    const res = await assist({ task: "polish", text: INPUT_TEXT });
    assert.strictEqual(res.status, 503);
    assert.ok(res.body.error);
    assert.strictEqual(res.body.details[0].code, "AI_PROVIDERS_UNAVAILABLE");
    assert.strictEqual(calls.refunds, 1);
  });

  it("returns 429 with {error, details} when the daily quota is exhausted", async () => {
    AiUsage.findOneAndUpdate = async () => {
      const err = new Error("E11000 duplicate key error");
      err.code = 11000;
      throw err;
    };

    const res = await assist({ task: "polish", text: INPUT_TEXT });
    assert.strictEqual(res.status, 429);
    assert.ok(res.body.error);
    assert.strictEqual(res.body.details[0].code, "AI_DAILY_LIMIT_REACHED");
    assert.strictEqual(res.body.details[0].limit, 10);
    assert.strictEqual(calls.providers.length, 0, "no provider call once the quota is exhausted");
  });

  it("rejects a suggestion that introduces a year not present in the input", async () => {
    useProviders({
      gemini: async () => okResponse("Since 1998, the valley is beautiful in spring and many visitors come to see the orchards."),
      groq: async () => okResponse("unused")
    });

    const res = await assist({ task: "polish", text: INPUT_TEXT });
    assert.strictEqual(res.status, 422);
    const codes = res.body.details.map((d) => d.code);
    assert.ok(codes.includes("AI_GUARD_REJECTED"));
    assert.ok(codes.includes("AI_GUARD_NEW_NUMBERS"));
  });

  it("rejects disallowed markup and out-of-proportion length in format output", async () => {
    useProviders({
      gemini: async () =>
        okResponse(`<p>${INPUT_TEXT}</p><script>alert(1)</script><p>${"Extra invented paragraph. ".repeat(20)}</p>`),
      groq: async () => okResponse("unused")
    });

    const res = await assist({ task: "format", text: INPUT_TEXT });
    assert.strictEqual(res.status, 422);
    const codes = res.body.details.map((d) => d.code);
    assert.ok(codes.includes("AI_GUARD_DISALLOWED_MARKUP"));
    assert.ok(codes.includes("AI_GUARD_LENGTH_OUT_OF_RANGE"));
  });

  it("returns sanitized HTML for format", async () => {
    useProviders({
      gemini: async () => okResponse("```html\n<h2 class=\"x\">Spring</h2><p>" + INPUT_TEXT + "</p>\n```"),
      groq: async () => okResponse("unused")
    });

    const res = await assist({ task: "format", text: INPUT_TEXT });
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.result.includes("<h2>Spring</h2>"), "attributes stripped by sanitizeArticleHTML");
    assert.ok(!res.body.result.includes("```"));
  });

  it("source_check keeps only sentences copied from the input", async () => {
    const text = "Hunza has old forts. The fort was built by local rulers.";
    useProviders({
      gemini: async () =>
        okResponse(JSON.stringify({
          flags: [
            { sentence: "The fort was built by local rulers.", reason: "No listed source covers this claim." },
            { sentence: "The fort was built in 1200 AD.", reason: "Invented sentence." }
          ]
        })),
      groq: async () => okResponse("unused")
    });

    const res = await assist({ task: "source_check", text, sources: [{ title: "Forts of Hunza" }] });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.result.flags.length, 1);
    assert.strictEqual(res.body.result.flags[0].sentence, "The fort was built by local rulers.");
    assert.strictEqual(res.body.result.discarded, 1);
  });

  it("rejects input over AI_MAX_INPUT_CHARS and unknown tasks with 400", async () => {
    const tooLong = await assist({ task: "polish", text: "a".repeat(4001) });
    assert.strictEqual(tooLong.status, 400);
    assert.strictEqual(tooLong.body.details[0].code, "INPUT_TOO_LONG");

    const badTask = await assist({ task: "write_article", text: INPUT_TEXT });
    assert.strictEqual(badTask.status, 400);
    assert.strictEqual(badTask.body.details[0].code, "INVALID_TASK");
    assert.strictEqual(calls.providers.length, 0);
  });
});
