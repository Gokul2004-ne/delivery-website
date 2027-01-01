// Base URL uses Vite's /api proxy by default, or VITE_API_URL if set
const API_BASE = import.meta.env.VITE_API_URL || "/api";

/**
 * Helper to call backend JSON endpoints and throw readable error messages.
 */
async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    ...options
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data;
}

export function fetchStore() {
  return request("/store");
}

export function saveStoreSettings(payload) {
  return request("/store", {
    method: "PUT",
    body: JSON.stringify(payload)
  });
}

export function fetchCustomers() {
  return request("/customers");
}

export function createCustomer(customerData) {
  return request("/customers", {
    method: "POST",
    body: JSON.stringify(customerData)
  });
}

export function updateCustomer(id, customerData) {
  return request(`/customers/${id}`, {
    method: "PUT",
    body: JSON.stringify(customerData)
  });
}

export function deleteCustomer(id) {
  return request(`/customers/${id}`, {
    method: "DELETE"
  });
}

export function fetchDeliveryFee(id, surge) {
  return request(`/customers/${id}/delivery-fee?surge=${Boolean(surge)}`);
}

export function generatePaymentLink(id, productAmount, surge, redeemCode) {
  return request(`/customers/${id}/generate-link`, {
    method: "POST",
    body: JSON.stringify({
      productAmount,
      surge: Boolean(surge),
      ...(redeemCode ? { redeemCode } : {})
    })
  });
}

export function submitCustomer(id) {
  return request(`/customers/${id}/submit`, {
    method: "POST"
  });
}

export function checkCustomerPayment(id) {
  return request(`/customers/${id}/check-payment`, {
    method: "POST"
  });
}

export function syncAllCustomerPayments() {
  return request("/customers/sync-payments", {
    method: "POST"
  });
}

export function searchAddresses(query) {
  return request(`/geocode?q=${encodeURIComponent(query)}`);
}

export function reverseGeocodeCoords(lat, lng) {
  return request(`/reverse-geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
}

export function createOrder({
  amount,
  currency = "INR",
  receipt,
  customerId,
  productAmount,
  redeemCode
}) {
  return request("/create-order", {
    method: "POST",
    body: JSON.stringify({
      amount,
      currency,
      receipt,
      ...(customerId ? { customerId } : {}),
      ...(productAmount !== undefined ? { productAmount } : {}),
      ...(redeemCode ? { redeemCode } : {})
    })
  });
}

export function applyRedeemCode(code) {
  return request("/apply-redeem", {
    method: "POST",
    body: JSON.stringify({ code })
  });
}

export function verifyPayment(payload) {
  return request("/verify-payment", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function fetchPublicConfig() {
  return request("/config");
}
