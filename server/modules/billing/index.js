// server/modules/billing/index.js

const NoOpBillingProvider = require("./noOpBillingProvider");

let billingProviderInstance = null;

function getBillingProvider() {
  if (!billingProviderInstance) {
    billingProviderInstance = new NoOpBillingProvider();
  }
  return billingProviderInstance;
}

module.exports = {
  getBillingProvider
};
