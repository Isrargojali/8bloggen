// server/modules/billing/noOpBillingProvider.js

const BillingProvider = require("./billingProvider");

/**
 * No-Op Billing Provider for pilot and test environments (Part 18 & 19)
 * Strictly avoids fake purchases and throws structured error if checkout is triggered.
 */
class NoOpBillingProvider extends BillingProvider {
  async createCheckout() {
    const error = new Error("Online payment processing is not configured during the platform pilot. Upgrades are managed manually by administrators.");
    error.statusCode = 501;
    error.code = "BILLING_PROVIDER_NOT_CONFIGURED";
    throw error;
  }

  async cancelSubscription() {
    const error = new Error("Subscription cancellation via payment gateway is not supported in pilot mode.");
    error.statusCode = 501;
    error.code = "BILLING_PROVIDER_NOT_CONFIGURED";
    throw error;
  }

  async updateSubscription() {
    const error = new Error("Subscription modification via payment gateway is not supported in pilot mode.");
    error.statusCode = 501;
    error.code = "BILLING_PROVIDER_NOT_CONFIGURED";
    throw error;
  }

  async handleWebhook() {
    return { received: true, handled: false, note: "No-op provider ignores webhooks." };
  }
}

module.exports = NoOpBillingProvider;
