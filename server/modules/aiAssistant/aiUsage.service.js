// server/modules/aiAssistant/aiUsage.service.js

/**
 * Per-user daily quota for the AI writing assistant.
 *
 * Limit resolution (read-only reuse of the existing quota service):
 *   1. plan.limits.aiRequestsPerDay, if the plan ever gains that field (not in the schema today);
 *   2. otherwise AI_DAILY_LIMIT_PAID when the user's plan has price > 0, else AI_DAILY_LIMIT_FREE.
 *
 * Counting uses one atomic upsert per request on (userId, UTC day):
 *   findOneAndUpdate({ userId, day, count < limit }, { $inc: { count: 1 } }, { upsert: true })
 * When the day's document is already at the limit, the filter misses and the upsert
 * collides with the unique index (E11000), which means the quota is exhausted.
 */

const mongoose = require("mongoose");
const quotaService = require("../quota/quota.service");

const DUPLICATE_KEY_CODE = 11000;

let indexesReady = null;

/**
 * Loads the AiUsage model lazily so nothing is registered (and no collection is created)
 * while the assistant is switched off. On first use with a live connection it builds the
 * unique { userId, day } index explicitly, because production runs with autoIndex: false
 * and the atomic quota depends on that index.
 */
async function getModel() {
  const AiUsage = require("../../models/AiUsage");
  if (mongoose.connection && mongoose.connection.readyState === 1) {
    if (!indexesReady) {
      indexesReady = AiUsage.createIndexes().catch((err) => {
        indexesReady = null;
        throw err;
      });
    }
    await indexesReady;
  }
  return AiUsage;
}

function utcDay(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

class AiUsageService {
  async resolveDailyLimit(userId, config) {
    let plan = null;
    try {
      const subscription = await quotaService.getSubscription("USER", userId);
      plan = subscription && subscription.plan ? subscription.plan : null;
    } catch (err) {
      plan = null;
    }

    const planLimit = plan && plan.limits ? plan.limits.aiRequestsPerDay : undefined;
    if (Number.isInteger(planLimit) && planLimit >= 0) {
      return planLimit;
    }

    const isPaid = Boolean(plan && Number(plan.price) > 0);
    return isPaid ? config.dailyLimitPaid : config.dailyLimitFree;
  }

  async getUsedToday(userId, day = utcDay()) {
    const AiUsage = await getModel();
    const doc = await AiUsage.findOne({ userId, day }, { count: 1 }, { lean: true });
    return doc && typeof doc.count === "number" ? doc.count : 0;
  }

  /**
   * Atomically consumes one request from today's quota.
   * @returns {Promise<{ allowed: boolean, used: number, limit: number, day: string }>}
   */
  async consume(userId, limit, day = utcDay()) {
    if (!limit || limit <= 0) {
      return { allowed: false, used: 0, limit: 0, day };
    }

    const AiUsage = await getModel();

    // Two attempts: a concurrent first-of-day insert can also raise E11000 while under the limit.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const doc = await AiUsage.findOneAndUpdate(
          { userId, day, count: { $lt: limit } },
          { $inc: { count: 1 } },
          { upsert: true, new: true, lean: true, setDefaultsOnInsert: true }
        );
        return { allowed: true, used: doc && typeof doc.count === "number" ? doc.count : 1, limit, day };
      } catch (err) {
        if (!err || err.code !== DUPLICATE_KEY_CODE) {
          throw err;
        }
      }
    }

    return { allowed: false, used: limit, limit, day };
  }

  /**
   * Returns one request to the quota (used when every provider failed and no work was done).
   */
  async refund(userId, day) {
    try {
      const AiUsage = await getModel();
      await AiUsage.updateOne({ userId, day, count: { $gt: 0 } }, { $inc: { count: -1 } });
    } catch (err) {
      // Refund is best-effort; never fail the request because of it.
    }
  }
}

module.exports = new AiUsageService();
module.exports.utcDay = utcDay;
