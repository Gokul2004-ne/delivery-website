const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const Razorpay = require("razorpay");

const db = require("./db");
const { PRICING_CONFIG, calculateDeliveryFee } = require("./config/pricingConfig");
const {
  geocodeAddress,
  reverseGeocode,
  searchAddressSuggestions,
  getRoadDistanceKm
} = require("./services/distanceService");

// Load environment variables from backend/.env
dotenv.config({ path: path.join(__dirname, ".env") });

const app = express();
const PORT = process.env.PORT || 5000;

// Allow cross-origin requests from FRONTEND_URL or local Vite dev server
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173"
  })
);
// Capture raw request body for exact byte-for-byte HMAC webhook verification
app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf;
    }
  })
);

// Strict allowlist for outgoing MedRep360 payment callback URLs (prevents SSRF)
const ALLOWED_MEDREP_CALLBACK_URLS = new Set([
  "https://medrep360-769465653797.asia-south1.run.app/api/webhooks/delivery-payment",
  "https://dev---medrep360-z2tynjctqa-el.a.run.app/api/webhooks/delivery-payment"
]);

function getAllowedMedrepCallbackUrl(candidate) {
  const url =
    typeof candidate === "string" && candidate.trim()
      ? candidate.trim()
      : (process.env.MEDREP_PAYMENT_CALLBACK_URL || "").trim();

  if (!url || !ALLOWED_MEDREP_CALLBACK_URLS.has(url)) {
    return null;
  }
  return url;
}

/**
 * Constant-time string comparison helper for secrets, API keys, and HMAC signatures.
 */
function timingSafeEqualString(expected, actual) {
  if (typeof expected !== "string" || typeof actual !== "string") return false;
  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(actual, "utf8");
  return (
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf)
  );
}

/**
 * Middleware protecting server-to-server MedRep endpoints with X-Medrep-Api-Key.
 * Fails closed: returns 503 if MEDREP_API_KEY is unset, 401 if missing/invalid.
 */
function requireMedrepApiKey(req, res, next) {
  const expectedKey = (process.env.MEDREP_API_KEY || "").trim();
  if (!expectedKey) {
    return res.status(503).json({
      error: "MEDREP_API_KEY is not configured on the server."
    });
  }

  const providedKey = (req.get("X-Medrep-Api-Key") || "").trim();
  if (!providedKey || !timingSafeEqualString(expectedKey, providedKey)) {
    return res.status(401).json({
      error: "Unauthorized: invalid or missing X-Medrep-Api-Key header."
    });
  }

  return next();
}

/**
 * Sends a signed payment confirmation callback to MedRep360.
 * Refuses to send if MEDREP_WEBHOOK_SECRET is unset or callback URL is not allowlisted.
 */
async function notifyMedrepPaymentPaid(payload, callbackUrlOverride) {
  const webhookSecret = (process.env.MEDREP_WEBHOOK_SECRET || "").trim();
  if (!webhookSecret) {
    console.error("[notifyMedrepPaymentPaid] Refusing to send: MEDREP_WEBHOOK_SECRET is unset.");
    return { ok: false, error: "MEDREP_WEBHOOK_SECRET is not configured." };
  }

  const targetUrl = getAllowedMedrepCallbackUrl(callbackUrlOverride);
  if (!targetUrl) {
    console.error(
      "[notifyMedrepPaymentPaid] Refusing to send: callback URL is missing or not allowlisted."
    );
    return { ok: false, error: "Callback URL is not allowlisted." };
  }

  // Serialize once and sign the exact raw bytes sent on the wire
  const rawPayload = JSON.stringify(payload);
  const signature = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawPayload)
    .digest("hex");

  try {
    const response = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Medrep-Webhook-Signature": signature
      },
      body: rawPayload
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      console.error(
        `[notifyMedrepPaymentPaid] Callback failed (${response.status}): ${text.slice(0, 200)}`
      );
      return { ok: false, status: response.status, error: "Callback endpoint rejected request." };
    }

    return { ok: true, status: response.status, url: targetUrl };
  } catch (err) {
    console.error(`[notifyMedrepPaymentPaid] Network error: ${err.message}`);
    return { ok: false, error: err.message };
  }
}

/**
 * Validates customer name, 10-digit phone number, and address.
 */
function validateCustomerInput(body) {
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  const address = typeof body?.address === "string" ? body.address.trim() : "";

  if (!name) return { error: "Name is required." };
  if (!/^\d{10}$/.test(phone)) return { error: "Phone number must be exactly 10 digits." };
  if (!address) return { error: "Address is required." };

  return { data: { name, phone, address } };
}

/**
 * Attaches live feeBreakdown (deliveryCharge, outOfRange) to a customer record.
 */
function enrichCustomer(customer, surgeEnabled) {
  const feeBreakdown = calculateDeliveryFee(customer.distanceKm, surgeEnabled);
  const paymentStatus =
    customer.paymentStatus ||
    (customer.paymentId
      ? "Paid"
      : customer.paymentLinkId || customer.orderId
      ? "Pending"
      : "Not Paid");
  return {
    ...customer,
    paymentStatus,
    feeBreakdown,
    deliveryCharge: feeBreakdown && !feeBreakdown.outOfRange ? feeBreakdown.total : null,
    outOfRange: Boolean(feeBreakdown?.outOfRange)
  };
}

/**
 * Validates explicit { lat, lng } coordinates sent from map pin / autocomplete selection.
 */
function parseExplicitCoords(body, fallbackAddress) {
  const lat = body?.lat;
  const lng = body?.lng;
  if (lat === undefined || lat === null || lng === undefined || lng === null || lat === "" || lng === "") {
    return null;
  }

  const numLat = Number(lat);
  const numLng = Number(lng);
  if (
    !Number.isFinite(numLat) ||
    !Number.isFinite(numLng) ||
    numLat < -90 ||
    numLat > 90 ||
    numLng < -180 ||
    numLng > 180
  ) {
    const err = new Error("Invalid latitude or longitude coordinates.");
    err.statusCode = 400;
    throw err;
  }

  const displayName =
    typeof body?.resolvedAddress === "string" && body.resolvedAddress.trim()
      ? body.resolvedAddress.trim()
      : fallbackAddress;

  return { lat: numLat, lng: numLng, displayName };
}

/**
 * Ensures a customer has lat/lng and road distance from the given store.
 */
async function syncCustomerDistance(customer, store) {
  let lat = customer.lat;
  let lng = customer.lng;
  let resolvedAddress = customer.resolvedAddress || null;

  if (lat === null || lng === null) {
    const geo = await geocodeAddress(customer.address, store);
    lat = geo.lat;
    lng = geo.lng;
    resolvedAddress = geo.displayName;
  }

  let distanceKm = null;
  if (store && store.lat !== null && store.lng !== null) {
    distanceKm = await getRoadDistanceKm({ lat: store.lat, lng: store.lng }, { lat, lng });
  }

  return { ...customer, lat, lng, resolvedAddress, distanceKm };
}

/**
 * Creates a Razorpay client using test keys from .env.
 */
function getRazorpayClient() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (
    !keyId ||
    !keySecret ||
    keyId.includes("your_key_id") ||
    keySecret.includes("your_razorpay")
  ) {
    const err = new Error(
      "Razorpay test keys are missing. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env."
    );
    err.statusCode = 400;
    throw err;
  }

  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret
  });
}

/**
 * Checks Razorpay directly for a customer's Payment Link and/or Order status
 * and persists the verified status in db.json (works even without webhooks).
 */
async function syncCustomerPaymentFromRazorpay(customer) {
  if (!customer) return { customer: null, changed: false, skipped: true };
  if (customer.paymentStatus === "Paid") {
    return { customer, changed: false, skipped: true };
  }
  if (!customer.paymentLinkId && !customer.orderId) {
    return { customer, changed: false, skipped: true };
  }

  const razorpay = getRazorpayClient();
  const checkedAt = new Date().toISOString();
  let updates = null;

  // 1) Check Standard Checkout Order payments first if an orderId exists
  if (customer.orderId) {
    const paymentsRes = await razorpay.orders.fetchPayments(customer.orderId);
    const items = Array.isArray(paymentsRes?.items) ? paymentsRes.items : [];
    const captured = items.find((p) => p.status === "captured");
    const authorized = items.find((p) => p.status === "authorized");
    const failed = items.find((p) => p.status === "failed");

    if (captured) {
      updates = {
        paymentStatus: "Paid",
        paymentId: captured.id,
        paidAt: captured.created_at
          ? new Date(captured.created_at * 1000).toISOString()
          : checkedAt,
        ...(captured.amount
          ? { totalAmount: Math.round(Number(captured.amount)) / 100 }
          : {}),
        paymentCheckedAt: checkedAt
      };
    } else if (authorized) {
      updates = {
        paymentStatus: "Processing",
        paymentId: authorized.id,
        paymentCheckedAt: checkedAt
      };
    } else if (failed && !customer.paymentLinkId) {
      updates = {
        paymentStatus: "Failed",
        paymentCheckedAt: checkedAt
      };
    }
  }

  // 2) Check Razorpay Payment Link status if not yet marked Paid
  if ((!updates || updates.paymentStatus !== "Paid") && customer.paymentLinkId) {
    const pl = await razorpay.paymentLink.fetch(customer.paymentLinkId);
    const payments = Array.isArray(pl?.payments) ? pl.payments : [];
    const capturedLinkPayment =
      payments.find((p) => p.status === "captured") || payments[0] || null;
    const paidTimestamp = capturedLinkPayment?.created_at
      ? new Date(capturedLinkPayment.created_at * 1000).toISOString()
      : pl?.updated_at
      ? new Date(pl.updated_at * 1000).toISOString()
      : checkedAt;

    if (pl?.status === "paid") {
      updates = {
        paymentStatus: "Paid",
        ...(capturedLinkPayment?.payment_id
          ? { paymentId: capturedLinkPayment.payment_id }
          : {}),
        paidAt: customer.paidAt || paidTimestamp,
        ...(pl.amount_paid
          ? { totalAmount: Math.round(Number(pl.amount_paid)) / 100 }
          : {}),
        paymentCheckedAt: checkedAt
      };
    } else if (pl?.status === "partially_paid") {
      updates = {
        paymentStatus: "Partially Paid",
        ...(capturedLinkPayment?.payment_id
          ? { paymentId: capturedLinkPayment.payment_id }
          : {}),
        paymentCheckedAt: checkedAt
      };
    } else if (pl?.status === "expired") {
      updates = { paymentStatus: "Expired", paymentCheckedAt: checkedAt };
    } else if (pl?.status === "cancelled") {
      updates = { paymentStatus: "Cancelled", paymentCheckedAt: checkedAt };
    } else if (!updates) {
      updates = { paymentStatus: "Pending", paymentCheckedAt: checkedAt };
    }
  }

  if (!updates) {
    return { customer, changed: false, skipped: false };
  }

  const changed =
    updates.paymentStatus !== customer.paymentStatus ||
    (Boolean(updates.paymentId) && updates.paymentId !== customer.paymentId);

  const saved = db.updateCustomer(customer.id, updates);
  return { customer: saved, changed, skipped: false };
}

/**
 * Verifies an optional private redeem code against process.env.REDEEM_CODE
 * using constant-time comparison so the code is never exposed to the frontend.
 */
function isValidRedeemCode(input) {
  const configured = process.env.REDEEM_CODE;
  if (!configured || typeof input !== "string") return false;
  const submitted = input.trim();
  if (!submitted) return false;

  const expectedBuf = Buffer.from(configured, "utf8");
  const actualBuf = Buffer.from(submitted, "utf8");
  return (
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf)
  );
}

function getRedeemTotalInr() {
  const val = Number(process.env.REDEEM_TOTAL_INR);
  return Number.isFinite(val) && val >= 1 ? val : 7;
}

// Simple per-IP throttle for failed redeem code attempts
const redeemAttempts = new Map();
function isRedeemRateLimited(ip) {
  const now = Date.now();
  const entry = redeemAttempts.get(ip);
  if (!entry || now - entry.windowStart > 60000) return false;
  return entry.count >= 10;
}
function recordRedeemFailure(ip) {
  const now = Date.now();
  const entry = redeemAttempts.get(ip);
  if (!entry || now - entry.windowStart > 60000) {
    redeemAttempts.set(ip, { count: 1, windowStart: now });
  } else {
    entry.count += 1;
  }
}

// Health check
app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

// POST /api/apply-redeem - Validate optional redeem code on the backend only
app.post("/api/apply-redeem", (req, res) => {
  const ip = req.ip || req.socket?.remoteAddress || "unknown";
  if (isRedeemRateLimited(ip)) {
    return res.status(429).json({ valid: false, error: "Too many attempts. Try again later." });
  }

  const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
  if (!code || !isValidRedeemCode(code)) {
    recordRedeemFailure(ip);
    return res.status(400).json({ valid: false, error: "Invalid redeem code." });
  }

  redeemAttempts.delete(ip);
  return res.json({ valid: true, total: getRedeemTotalInr() });
});

// GET /api/config - Expose ONLY the public Razorpay Key ID (never KEY_SECRET)
app.get("/api/config", (req, res) => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const publicKeyId =
    keyId && !keyId.includes("your_key_id") ? keyId : null;
  res.json({ razorpayKeyId: publicKeyId });
});

// GET /api/geocode?q=... - Address autocomplete suggestions via Nominatim
app.get("/api/geocode", async (req, res) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const results = await searchAddressSuggestions(q, db.getStore());
    return res.json({ results });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      error: err.message || "Failed to search address suggestions."
    });
  }
});

// GET /api/reverse-geocode?lat=...&lng=... - Convert map pin coordinates to address label
app.get("/api/reverse-geocode", async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return res.status(400).json({ error: "Valid lat and lng query parameters are required." });
  }

  try {
    const result = await reverseGeocode(lat, lng);
    return res.json({ result });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      error: err.message || "Failed to reverse geocode coordinates."
    });
  }
});

// GET /api/store - Return saved store address, surge state, and pricing config
app.get("/api/store", (req, res) => {
  res.json({
    store: db.getStore(),
    surgeEnabled: db.getSurgeEnabled(),
    pricingConfig: PRICING_CONFIG
  });
});

// PUT /api/store - Save/edit store address (geocoded) and/or toggle surge mode
app.put("/api/store", async (req, res) => {
  try {
    // Allow updating surge toggle independently or alongside address
    if (typeof req.body?.surgeEnabled === "boolean") {
      db.setSurgeEnabled(req.body.surgeEnabled);
    }

    let store = db.getStore();
    const rawAddress = req.body?.address;

    if (rawAddress !== undefined) {
      const address = typeof rawAddress === "string" ? rawAddress.trim() : "";
      if (!address) {
        return res.status(400).json({ error: "Store address is required." });
      }

      const explicit = parseExplicitCoords(req.body, address);
      const geo = explicit || (await geocodeAddress(address));
      store = db.saveStore({
        address,
        resolvedAddress: geo.displayName,
        lat: geo.lat,
        lng: geo.lng,
        displayName: geo.displayName,
        updatedAt: new Date().toISOString()
      });

      // Recalculate road distance for all existing customers from the new store location
      const existingCustomers = db.getAllCustomers();
      const updatedCustomers = [];
      for (const customer of existingCustomers) {
        try {
          const synced = await syncCustomerDistance(customer, store);
          updatedCustomers.push(synced);
        } catch {
          // Keep customer even if an older address fails to geocode during store update
          updatedCustomers.push({ ...customer, distanceKm: null });
        }
      }
      db.replaceAllCustomers(updatedCustomers);
    }

    const surgeEnabled = db.getSurgeEnabled();
    const customers = db.getAllCustomers().map((c) => enrichCustomer(c, surgeEnabled));

    return res.json({
      store,
      surgeEnabled,
      pricingConfig: PRICING_CONFIG,
      customers
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      error: err.message || "Failed to save store settings."
    });
  }
});

// GET /api/customers - Fetch all customers with computed delivery fees
app.get("/api/customers", (req, res) => {
  try {
    const surgeEnabled = db.getSurgeEnabled();
    const customers = db.getAllCustomers().map((c) => enrichCustomer(c, surgeEnabled));
    res.json({ customers });
  } catch {
    res.status(500).json({ error: "Failed to load customers." });
  }
});

// POST /api/customers - Create customer, geocode address, and calculate road distance
app.post("/api/customers", async (req, res) => {
  const { error, data } = validateCustomerInput(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  try {
    const store = db.getStore();
    const explicit = parseExplicitCoords(req.body, data.address);
    const geo = explicit || (await geocodeAddress(data.address, store));
    let distanceKm = null;

    if (store && store.lat !== null && store.lng !== null) {
      distanceKm = await getRoadDistanceKm(
        { lat: store.lat, lng: store.lng },
        { lat: geo.lat, lng: geo.lng }
      );
    }

    const created = db.createCustomer({
      ...data,
      resolvedAddress: geo.displayName,
      lat: geo.lat,
      lng: geo.lng,
      distanceKm
    });

    const customer = enrichCustomer(created, db.getSurgeEnabled());
    return res.status(201).json({ customer });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      error: err.message || "Failed to save customer."
    });
  }
});

// PUT /api/customers/:id - Update customer, re-geocode, and recalculate distance
app.put("/api/customers/:id", async (req, res) => {
  const existing = db.getCustomerById(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: "Customer not found." });
  }

  const { error, data } = validateCustomerInput(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  try {
    const store = db.getStore();
    const explicit = parseExplicitCoords(req.body, data.address);
    const addressChanged = existing.address !== data.address;

    let geo;
    if (explicit) {
      geo = explicit;
    } else if (!addressChanged && existing.lat !== null && existing.lng !== null) {
      // Preserve existing pinned coordinates if only name or phone changed
      geo = {
        lat: existing.lat,
        lng: existing.lng,
        displayName: existing.resolvedAddress || existing.address
      };
    } else {
      geo = await geocodeAddress(data.address, store);
    }

    let distanceKm = null;
    if (store && store.lat !== null && store.lng !== null) {
      distanceKm = await getRoadDistanceKm(
        { lat: store.lat, lng: store.lng },
        { lat: geo.lat, lng: geo.lng }
      );
    }

    const updated = db.updateCustomer(req.params.id, {
      ...data,
      resolvedAddress: geo.displayName,
      lat: geo.lat,
      lng: geo.lng,
      distanceKm
    });

    const customer = enrichCustomer(updated, db.getSurgeEnabled());
    return res.json({ customer });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      error: err.message || "Failed to update customer."
    });
  }
});

// DELETE /api/customers/:id - Delete a customer
app.delete("/api/customers/:id", (req, res) => {
  try {
    const deleted = db.deleteCustomer(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Customer not found." });
    }
    return res.json({ message: "Customer deleted successfully." });
  } catch {
    return res.status(500).json({ error: "Failed to delete customer." });
  }
});

// GET /api/customers/:id/delivery-fee - Return full fare breakdown for a customer
app.get("/api/customers/:id/delivery-fee", async (req, res) => {
  const store = db.getStore();
  if (!store) {
    return res.status(400).json({ error: "Please set your store address first." });
  }

  let customer = db.getCustomerById(req.params.id);
  if (!customer) {
    return res.status(404).json({ error: "Customer not found." });
  }

  try {
    if (customer.distanceKm === null || customer.lat === null || customer.lng === null) {
      const synced = await syncCustomerDistance(customer, store);
      customer = db.updateCustomer(customer.id, {
        lat: synced.lat,
        lng: synced.lng,
        distanceKm: synced.distanceKm
      });
    }

    const surge =
      req.query.surge !== undefined
        ? req.query.surge === "true"
        : db.getSurgeEnabled();

    const breakdown = calculateDeliveryFee(customer.distanceKm, surge);
    if (!breakdown) {
      return res.status(400).json({ error: "Distance could not be calculated." });
    }
    if (breakdown.outOfRange) {
      return res.status(400).json({ error: "Out of delivery range", breakdown });
    }

    return res.json({ breakdown, storeAddress: store.address });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      error: err.message || "Failed to calculate delivery fee."
    });
  }
});

// POST /api/customers/sync-payments - Check Razorpay for all unpaid links/orders
app.post("/api/customers/sync-payments", async (req, res) => {
  try {
    const surgeEnabled = db.getSurgeEnabled();
    const allCustomers = db.getAllCustomers();
    let updatedCount = 0;
    const errors = [];

    for (const customer of allCustomers) {
      if (customer.paymentStatus === "Paid") continue;
      if (!customer.paymentLinkId && !customer.orderId) continue;
      try {
        const result = await syncCustomerPaymentFromRazorpay(customer);
        if (result.changed) updatedCount += 1;
      } catch (err) {
        errors.push({
          customerId: customer.id,
          error: err?.error?.description || err?.message || "Failed to check payment status."
        });
      }
    }

    const refreshed = db.getAllCustomers().map((c) => enrichCustomer(c, surgeEnabled));
    return res.json({
      customers: refreshed,
      updatedCount,
      errors
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      error: err?.error?.description || err?.message || "Failed to sync payment statuses."
    });
  }
});

// POST /api/customers/:id/check-payment - Check Razorpay status for a single customer
app.post("/api/customers/:id/check-payment", async (req, res) => {
  const existing = db.getCustomerById(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: "Customer not found." });
  }

  if (!existing.paymentLinkId && !existing.orderId && existing.paymentStatus !== "Paid") {
    return res.status(400).json({
      error: "No payment link or order has been created for this customer yet."
    });
  }

  try {
    const result = await syncCustomerPaymentFromRazorpay(existing);
    const enriched = enrichCustomer(result.customer || existing, db.getSurgeEnabled());
    return res.json({
      customer: enriched,
      paymentStatus: enriched.paymentStatus,
      changed: result.changed
    });
  } catch (err) {
    const status = err.statusCode || err.status || 500;
    return res.status(status).json({
      error: err?.error?.description || err?.message || "Failed to check payment status with Razorpay."
    });
  }
});

// POST /api/customers/:id/generate-link - Create a Razorpay Payment Link
app.post("/api/customers/:id/generate-link", async (req, res) => {
  const store = db.getStore();
  if (!store) {
    return res.status(400).json({ error: "Please set your store address first." });
  }

  let customer = db.getCustomerById(req.params.id);
  if (!customer) {
    return res.status(404).json({ error: "Customer not found." });
  }
  if (customer.paymentStatus === "Paid" && !req.body?.forceNew) {
    return res.status(409).json({
      error: "Payment is already completed for this customer."
    });
  }

  const rawProductAmount = Number(req.body?.productAmount);
  if (!Number.isFinite(rawProductAmount) || rawProductAmount <= 0) {
    return res.status(400).json({
      error: "Product amount is required and must be greater than ₹0."
    });
  }
  const productAmount = Math.round(rawProductAmount * 100) / 100;

  try {
    if (customer.distanceKm === null || customer.lat === null || customer.lng === null) {
      const synced = await syncCustomerDistance(customer, store);
      customer = db.updateCustomer(customer.id, {
        lat: synced.lat,
        lng: synced.lng,
        distanceKm: synced.distanceKm
      });
    }

    // Always recalculate the delivery charge on the backend (never trust client-sent fee)
    const surge =
      typeof req.body?.surge === "boolean" ? req.body.surge : db.getSurgeEnabled();
    const breakdown = calculateDeliveryFee(customer.distanceKm, surge);

    if (!breakdown) {
      return res.status(400).json({ error: "Could not calculate delivery charge." });
    }
    if (breakdown.outOfRange) {
      return res.status(400).json({ error: "Out of delivery range" });
    }

    const deliveryCharge = breakdown.total;
    const rawRedeemCode =
      typeof req.body?.redeemCode === "string" ? req.body.redeemCode.trim() : "";
    let redeemApplied = false;

    if (rawRedeemCode) {
      const ip = req.ip || req.socket?.remoteAddress || "unknown";
      if (isRedeemRateLimited(ip)) {
        return res.status(429).json({ error: "Too many attempts. Try again later." });
      }
      if (!isValidRedeemCode(rawRedeemCode)) {
        recordRedeemFailure(ip);
        return res.status(400).json({ error: "Invalid redeem code." });
      }
      redeemAttempts.delete(ip);
      redeemApplied = true;
    }

    const total = redeemApplied
      ? getRedeemTotalInr()
      : Math.round((productAmount + deliveryCharge) * 100) / 100;

    const razorpay = getRazorpayClient();

    // Razorpay expects the total amount in paise (1 INR = 100 paise)
    const amountInPaise = Math.round(total * 100);

    const paymentLink = await razorpay.paymentLink.create({
      amount: amountInPaise,
      currency: "INR",
      description: redeemApplied
        ? `Order for ${customer.name} (Total ₹${total})`
        : `Order for ${customer.name}: Product ₹${productAmount} + Delivery ₹${deliveryCharge}`,
      customer: {
        name: customer.name,
        contact: `+91${customer.phone}`
      },
      notes: {
        product_amount: String(productAmount),
        delivery_charge: String(deliveryCharge),
        distance_km: String(breakdown.distanceKm),
        ...(redeemApplied ? { redeem_applied: "true" } : {})
      },
      notify: {
        sms: false,
        email: false
      }
    });

    const updated = db.updateCustomer(customer.id, {
      productAmount,
      deliveryCharge,
      billedDeliveryCharge: deliveryCharge,
      totalAmount: total,
      paymentLinkId: paymentLink.id,
      paymentLinkUrl: paymentLink.short_url,
      orderId: null,
      paymentId: null,
      paymentStatus: "Pending",
      paidAt: null,
      status: "Link Generated"
    });

    return res.json({
      customer: enrichCustomer(updated, surge),
      breakdown,
      totals: {
        productAmount,
        deliveryCharge,
        total
      },
      paymentLink: {
        id: paymentLink.id,
        short_url: paymentLink.short_url
      }
    });
  } catch (err) {
    const status = err.statusCode || err.status || 500;
    const message =
      err?.error?.description ||
      err?.message ||
      "Failed to create Razorpay payment link.";
    return res.status(status).json({ error: message });
  }
});

// POST /api/create-order - Create a Razorpay Standard Checkout order
app.post("/api/create-order", async (req, res) => {
  const rawRedeemCode =
    typeof req.body?.redeemCode === "string" ? req.body.redeemCode.trim() : "";
  let redeemApplied = false;

  if (rawRedeemCode) {
    const ip = req.ip || req.socket?.remoteAddress || "unknown";
    if (isRedeemRateLimited(ip)) {
      return res.status(429).json({ error: "Too many attempts. Try again later." });
    }
    if (!isValidRedeemCode(rawRedeemCode)) {
      recordRedeemFailure(ip);
      return res.status(400).json({ error: "Invalid redeem code." });
    }
    redeemAttempts.delete(ip);
    redeemApplied = true;
  }

  const rawAmount = redeemApplied
    ? Math.round(getRedeemTotalInr() * 100)
    : Number(req.body?.amount);

  if (!Number.isInteger(rawAmount) || rawAmount < 100) {
    return res.status(400).json({
      error: "Amount must be an integer of at least 100 paise (₹1)."
    });
  }

  const currency =
    typeof req.body?.currency === "string" && req.body.currency.trim()
      ? req.body.currency.trim().toUpperCase()
      : "INR";

  const rawReceipt =
    typeof req.body?.receipt === "string" && req.body.receipt.trim()
      ? req.body.receipt.trim().slice(0, 40)
      : `rcpt_${Date.now()}`;

  const customerId =
    typeof req.body?.customerId === "string" && req.body.customerId.trim()
      ? req.body.customerId.trim()
      : null;
  let customerRecord = null;
  if (customerId) {
    customerRecord = db.getCustomerById(customerId);
    if (customerRecord && customerRecord.paymentStatus === "Paid" && !req.body?.forceNew) {
      return res.status(409).json({
        error: "Payment is already completed for this customer."
      });
    }
  }

  try {
    const razorpay = getRazorpayClient();
    const order = await razorpay.orders.create({
      amount: rawAmount,
      currency,
      receipt: rawReceipt,
      ...(customerRecord ? { notes: { customer_id: customerRecord.id } } : {})
    });

    // Save orderId right away so webhook/status sync works even if the tab closes during UPI redirect
    if (customerRecord) {
      const updates = {
        orderId: order.id,
        paymentStatus: "Pending",
        totalAmount: Math.round(Number(order.amount)) / 100
      };
      const parsedProduct = Number(req.body?.productAmount);
      if (Number.isFinite(parsedProduct) && parsedProduct > 0) {
        updates.productAmount = Math.round(parsedProduct * 100) / 100;
        const fee = calculateDeliveryFee(customerRecord.distanceKm, db.getSurgeEnabled());
        if (fee && !fee.outOfRange) {
          updates.billedDeliveryCharge = fee.total;
        }
      }
      db.updateCustomer(customerRecord.id, updates);
    }

    return res.json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency
    });
  } catch (err) {
    const description = err?.error?.description || err?.message || "Failed to create Razorpay order.";
    const isAuthError =
      err?.statusCode === 401 ||
      err?.status === 401 ||
      /authentication failed|keys are missing/i.test(description);

    return res.status(isAuthError ? 401 : 500).json({ error: description });
  }
});

// POST /api/verify-payment - Verify Razorpay Standard Checkout HMAC-SHA256 signature
app.post("/api/verify-payment", (req, res) => {
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    customerId,
    productAmount,
    redeemCode
  } = req.body || {};

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({
      verified: false,
      error: "Missing required fields: razorpay_order_id, razorpay_payment_id, and razorpay_signature."
    });
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret || keySecret.includes("your_razorpay")) {
    return res.status(401).json({
      verified: false,
      error: "Razorpay key secret is missing in backend/.env."
    });
  }

  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedSignature, "utf8");
  const receivedBuf = Buffer.from(String(razorpay_signature), "utf8");
  const signaturesMatch =
    expectedBuf.length === receivedBuf.length &&
    crypto.timingSafeEqual(expectedBuf, receivedBuf);

  if (!signaturesMatch) {
    return res.status(400).json({
      verified: false,
      error: "Invalid payment signature. Payment not marked as paid."
    });
  }

  // Optionally record verified payment on the existing customer document (no new DB tables)
  let updatedCustomer = null;
  if (customerId) {
    const existing = db.getCustomerById(customerId);
    if (existing) {
      const updates = {
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        paymentStatus: "Paid",
        paidAt: existing.paidAt || new Date().toISOString()
      };

      const parsedProduct = Number(productAmount);
      const redeemApplied = isValidRedeemCode(redeemCode);
      if (Number.isFinite(parsedProduct) && parsedProduct > 0) {
        const fee = calculateDeliveryFee(existing.distanceKm, db.getSurgeEnabled());
        if (fee && !fee.outOfRange) {
          const cleanProduct = Math.round(parsedProduct * 100) / 100;
          updates.productAmount = cleanProduct;
          updates.billedDeliveryCharge = fee.total;
          updates.totalAmount = redeemApplied
            ? getRedeemTotalInr()
            : Math.round((cleanProduct + fee.total) * 100) / 100;
        }
      }

      updatedCustomer = enrichCustomer(
        db.updateCustomer(customerId, updates),
        db.getSurgeEnabled()
      );
    }
  }

  return res.json({
    verified: true,
    message: "Payment verified successfully.",
    order_id: razorpay_order_id,
    payment_id: razorpay_payment_id,
    ...(updatedCustomer ? { customer: updatedCustomer } : {})
  });
});

// POST /api/customers/:id/submit - Mark customer record as Submitted
app.post("/api/customers/:id/submit", (req, res) => {
  const customer = db.getCustomerById(req.params.id);
  if (!customer) {
    return res.status(404).json({ error: "Customer not found." });
  }

  if (!customer.paymentLinkUrl) {
    return res.status(400).json({
      error: "Please generate a payment link before submitting."
    });
  }

  try {
    const updated = db.updateCustomer(customer.id, {
      status: "Submitted",
      submittedAt: new Date().toISOString()
    });
    return res.json({ customer: enrichCustomer(updated, db.getSurgeEnabled()) });
  } catch {
    return res.status(500).json({ error: "Failed to submit customer record." });
  }
});

// POST /api/medrep/auto-payment-link - Protected endpoint for MedRep360 auto payment links
app.post("/api/medrep/auto-payment-link", requireMedrepApiKey, async (req, res) => {
  const store = db.getStore();
  if (!store) {
    return res.status(400).json({ error: "Please set your store address first." });
  }

  const name =
    typeof (req.body?.name ?? req.body?.customerName) === "string"
      ? String(req.body?.name ?? req.body?.customerName).trim()
      : "";
  const rawPhone = String(req.body?.phone ?? req.body?.customerPhone ?? "").replace(/\D/g, "");
  const phone = rawPhone.length > 10 ? rawPhone.slice(-10) : rawPhone;
  const address =
    typeof (req.body?.address ?? req.body?.customerAddress) === "string"
      ? String(req.body?.address ?? req.body?.customerAddress).trim()
      : "";
  const rawProductAmount = Number(req.body?.productAmount ?? req.body?.product_amount);
  const refCode =
    typeof (req.body?.refCode ?? req.body?.ref_code ?? req.body?.reference_id) === "string"
      ? String(req.body?.refCode ?? req.body?.ref_code ?? req.body?.reference_id).trim()
      : null;

  if (!name) return res.status(400).json({ error: "Customer name is required." });
  if (!/^\d{10}$/.test(phone)) {
    return res.status(400).json({ error: "Phone number must be 10 digits." });
  }
  if (!address) return res.status(400).json({ error: "Delivery address is required." });
  if (!Number.isFinite(rawProductAmount) || rawProductAmount <= 0) {
    return res.status(400).json({
      error: "A valid numeric productAmount greater than ₹0 is required."
    });
  }

  const requestedCallbackUrl =
    req.body?.medrepCallbackUrl ?? req.body?.callbackUrl ?? undefined;
  let validatedCallbackUrl = null;
  if (requestedCallbackUrl !== undefined && String(requestedCallbackUrl).trim() !== "") {
    validatedCallbackUrl = getAllowedMedrepCallbackUrl(String(requestedCallbackUrl));
    if (!validatedCallbackUrl) {
      return res.status(400).json({
        error: "medrepCallbackUrl is not in the allowed MedRep360 callback list."
      });
    }
  }

  try {
    const explicit = parseExplicitCoords(req.body, address);
    const geo = explicit || (await geocodeAddress(address, store));
    const distanceKm = await getRoadDistanceKm(
      { lat: store.lat, lng: store.lng },
      { lat: geo.lat, lng: geo.lng }
    );

    const surge =
      typeof req.body?.surge === "boolean" ? req.body.surge : db.getSurgeEnabled();
    const breakdown = calculateDeliveryFee(distanceKm, surge);
    if (!breakdown) {
      return res.status(400).json({ error: "Could not calculate delivery charge." });
    }
    if (breakdown.outOfRange) {
      return res.status(400).json({ error: "Out of delivery range", breakdown });
    }

    const productAmount = Math.round(rawProductAmount * 100) / 100;
    const deliveryCharge = breakdown.total;
    const total = Math.round((productAmount + deliveryCharge) * 100) / 100;
    const amountInPaise = Math.round(total * 100);

    const customer = db.createCustomer({
      name,
      phone,
      address,
      resolvedAddress: geo.displayName,
      lat: geo.lat,
      lng: geo.lng,
      distanceKm
    });

    const razorpay = getRazorpayClient();
    const paymentLink = await razorpay.paymentLink.create({
      amount: amountInPaise,
      currency: "INR",
      description: `Order for ${name}: Product ₹${productAmount} + Delivery ₹${deliveryCharge}`,
      customer: {
        name,
        contact: `+91${phone}`
      },
      notes: {
        customer_id: customer.id,
        product_amount: String(productAmount),
        delivery_charge: String(deliveryCharge),
        distance_km: String(breakdown.distanceKm),
        ...(refCode ? { ref_code: refCode } : {})
      },
      notify: {
        sms: false,
        email: false
      }
    });

    const updated = db.updateCustomer(customer.id, {
      productAmount,
      deliveryCharge,
      billedDeliveryCharge: deliveryCharge,
      totalAmount: total,
      paymentLinkId: paymentLink.id,
      paymentLinkUrl: paymentLink.short_url,
      status: "Link Generated",
      ...(refCode ? { refCode } : {}),
      ...(validatedCallbackUrl ? { medrepCallbackUrl: validatedCallbackUrl } : {})
    });

    return res.status(201).json({
      ok: true,
      customer: enrichCustomer(updated, surge),
      paymentLink: {
        id: paymentLink.id,
        short_url: paymentLink.short_url
      },
      breakdown,
      totals: {
        productAmount,
        deliveryCharge,
        total
      }
    });
  } catch (err) {
    const status = err.statusCode || err.status || 500;
    const message =
      err?.error?.description ||
      err?.message ||
      "Failed to create auto payment link.";
    return res.status(status).json({ error: message });
  }
});

// POST /api/webhooks/razorpay - Fail-closed Razorpay webhook verified against raw body bytes
app.post("/api/webhooks/razorpay", async (req, res) => {
  const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim();
  if (!webhookSecret) {
    return res.status(503).json({
      error: "RAZORPAY_WEBHOOK_SECRET is not configured on the server."
    });
  }

  const receivedSignature = (req.get("x-razorpay-signature") || "").trim();
  if (!receivedSignature || !req.rawBody || !Buffer.isBuffer(req.rawBody)) {
    return res.status(401).json({
      error: "Missing webhook signature or raw request body."
    });
  }

  const expectedSignature = crypto
    .createHmac("sha256", webhookSecret)
    .update(req.rawBody)
    .digest("hex");

  if (!timingSafeEqualString(expectedSignature, receivedSignature)) {
    return res.status(401).json({ error: "Invalid webhook signature." });
  }

  const event = req.body?.event || "";
  if (event !== "payment_link.paid" && event !== "payment.captured") {
    return res.json({ ok: true, ignored: true, event });
  }

  const paymentLinkEntity = req.body?.payload?.payment_link?.entity || null;
  const paymentEntity = req.body?.payload?.payment?.entity || null;
  const notes = {
    ...(paymentLinkEntity?.notes || {}),
    ...(paymentEntity?.notes || {})
  };

  const paymentLinkId = paymentLinkEntity?.id || null;
  const paymentId = paymentEntity?.id || null;
  const orderId = paymentEntity?.order_id || null;
  const refCode = notes.ref_code || null;
  const noteCustomerId = notes.customer_id || null;

  const customers = db.getAllCustomers();
  const matched =
    (paymentLinkId && customers.find((c) => c.paymentLinkId === paymentLinkId)) ||
    (orderId && customers.find((c) => c.orderId === orderId)) ||
    (noteCustomerId && customers.find((c) => c.id === noteCustomerId)) ||
    (refCode && customers.find((c) => c.refCode === refCode)) ||
    null;

  let updatedCustomer = matched;
  if (matched) {
    updatedCustomer = db.updateCustomer(matched.id, {
      paymentStatus: "Paid",
      paidAt: matched.paidAt || new Date().toISOString(),
      ...(paymentId ? { paymentId } : {}),
      ...(orderId ? { orderId } : {}),
      ...(paymentLinkId ? { paymentLinkId } : {})
    });
  }

  const amountPaise = paymentEntity?.amount ?? paymentLinkEntity?.amount ?? null;
  const callbackResult = await notifyMedrepPaymentPaid(
    {
      event,
      ref_code: refCode || updatedCustomer?.refCode || null,
      customer_id: updatedCustomer?.id || noteCustomerId || null,
      payment_link_id: paymentLinkId || updatedCustomer?.paymentLinkId || null,
      payment_id: paymentId,
      order_id: orderId,
      amount: amountPaise !== null ? Math.round(Number(amountPaise)) / 100 : updatedCustomer?.totalAmount ?? null,
      amount_paise: amountPaise,
      status: "paid",
      paid_at: new Date().toISOString()
    },
    updatedCustomer?.medrepCallbackUrl
  );

  return res.json({
    ok: true,
    event,
    handled: Boolean(updatedCustomer),
    callback: callbackResult
  });
});

// Serve the built React (Vite) frontend in production (single-server hosting like Hostinger)
const frontendDist = path.join(__dirname, "../frontend/dist");
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) {
      return next();
    }
    return res.sendFile(path.join(frontendDist, "index.html"));
  });
}

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Backend server running on http://localhost:${PORT}`);
  });
}

module.exports = {
  app,
  notifyMedrepPaymentPaid,
  getAllowedMedrepCallbackUrl
};
