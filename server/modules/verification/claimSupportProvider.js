// server/modules/verification/claimSupportProvider.js

/**
 * Claim Support Evaluation Provider Boundary
 * 
 * Evaluates whether reference claims are supported by provided sources.
 * Returns strictly categorical outputs: SUPPORTED | UNCERTAIN | UNSUPPORTED | SKIPPED
 * Never returns arbitrary floating point or percentage confidence scores.
 */
class ClaimSupportProvider {
  /**
   * Evaluate article claims against submitted sources.
   * 
   * @param {Object} articleData - { title, summary, contentHTML, sources }
   * @returns {Promise<{ outcome: "SUPPORTED"|"UNCERTAIN"|"UNSUPPORTED"|"SKIPPED", reason: string }>}
   */
  async evaluate(articleData) {
    try {
      // If Groq or advisory model is configured via GROQ_API_KEY
      if (!process.env.GROQ_API_KEY) {
        return {
          outcome: "SKIPPED",
          reason: "Advisory claim-support provider not configured. Routing to human review."
        };
      }

      // Check if sources exist
      if (!articleData.sources || articleData.sources.length === 0) {
        return {
          outcome: "UNSUPPORTED",
          reason: "No evidence sources available for claim support verification."
        };
      }

      // For Phase 4, return SKIPPED gracefully as an advisory boundary
      // to guarantee publication does not depend on third-party LLM uptime.
      return {
        outcome: "SKIPPED",
        reason: "Claim support analysis deferred to human editorial review."
      };
    } catch (err) {
      console.warn("Claim support provider evaluation failed gracefully:", err.message);
      return {
        outcome: "SKIPPED",
        reason: `Claim evaluation unavailable: ${err.message}`
      };
    }
  }
}

module.exports = new ClaimSupportProvider();
