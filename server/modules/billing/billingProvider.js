// server/modules/billing/billingProvider.js

/**
 * Abstract Billing Provider Interface (Part 18)
 * Establishes an architectural boundary for future payment gateway integration (e.g. Stripe)
 * without coupling core domain code to a specific commercial vendor.
 */
class BillingProvider {
  /**
   * Create a checkout session for plan upgrade
   * @param {Object} params - { entityType, entityId, plan, successUrl, cancelUrl }
   * @returns {Promise<Object>} { checkoutUrl, sessionId }
   */
  async createCheckout(params) {
    throw new Error("createCheckout() must be implemented by billing provider.");
  }

  /**
   * Cancel an active external subscription
   * @param {string} externalSubscriptionId
   * @returns {Promise<Object>}
   */
  async cancelSubscription(externalSubscriptionId) {
    throw new Error("cancelSubscription() must be implemented by billing provider.");
  }

  /**
   * Update subscription tier or billing cycle
   * @param {string} externalSubscriptionId
   * @param {Object} updates
   * @returns {Promise<Object>}
   */
  async updateSubscription(externalSubscriptionId, updates) {
    throw new Error("updateSubscription() must be implemented by billing provider.");
  }

  /**
   * Process incoming webhook payload securely
   * @param {Object} payload
   * @param {string} signature
   * @returns {Promise<Object>}
   */
  async handleWebhook(payload, signature) {
    throw new Error("handleWebhook() must be implemented by billing provider.");
  }
}

module.exports = BillingProvider;
