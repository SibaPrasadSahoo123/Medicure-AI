/**
 * Medicure AI — Razorpay service
 * ==============================
 * Thin, dependency-free integration with the Razorpay REST API (v1) plus the
 * two signature verifications the platform must perform server-side.
 *
 * WHY NO SDK: the official `razorpay` npm package adds a runtime dependency
 * for what is, in practice, three calls (create order, fetch payment, HMAC
 * verification). Using Node's built-in `fetch` + `crypto` keeps the install
 * surface unchanged and makes the auth flow explicit and auditable.
 *
 * SECURITY CONTRACT
 *  - RAZORPAY_KEY_SECRET / RAZORPAY_WEBHOOK_SECRET are read from env ONLY,
 *    never returned by any API endpoint and never logged.
 *  - The public key id (RAZORPAY_KEY_ID) is safe to expose to the browser —
 *    Razorpay checkout requires it — and is the only credential returned.
 */

import crypto from "crypto";
import { config } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { logger } from "../utils/logger.js";

const RAZORPAY_API = "https://api.razorpay.com/v1";
const ORDER_TIMEOUT_MS = 20_000;

function assertConfigured() {
  if (!config.razorpay.keyId || !config.razorpay.keySecret) {
    throw new ApiError(503,
      "Razorpay is not configured on this server. Set RAZORPAY_KEY_ID and " +
      "RAZORPAY_KEY_SECRET in server/.env (test mode keys are fine), then restart " +
      "the backend. Payments are disabled rather than simulated."
    );
  }
}

/** Basic-auth headers for the Razorpay REST API. */
function authHeaders() {
  const token = Buffer.from(
    `${config.razorpay.keyId}:${config.razorpay.keySecret}`
  ).toString("base64");
  return {
    "Content-Type": "application/json",
    Authorization: `Basic ${token}`,
  };
}

async function razorpayFetch(path, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ORDER_TIMEOUT_MS);
  try {
    const res = await fetch(`${RAZORPAY_API}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { ...authHeaders(), ...(init.headers ?? {}) },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const message =
        body?.error?.description ?? body?.error?.message ?? `Razorpay HTTP ${res.status}`;
      const err = new Error(message);
      err.status = res.status;
      throw err;
    }
    return body;
  } catch (e) {
    if (e.name === "AbortError") {
      const err = new Error("Razorpay API did not respond in time.");
      err.status = 504;
      throw err;
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** Constant-time string comparison. */
function safeEqual(a, b) {
  const ba = Buffer.from(String(a ?? ""), "utf8");
  const bb = Buffer.from(String(b ?? ""), "utf8");
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

export const razorpayService = {
  isConfigured() {
    return Boolean(config.razorpay.keyId && config.razorpay.keySecret);
  },

  isWebhookConfigured() {
    return Boolean(config.razorpay.webhookSecret);
  },

  getPublicKeyId() {
    return config.razorpay.keyId || "";
  },

  /**
   * Create a Razorpay order. Amount must already be in PAISA.
   * @returns {{ id, amount, currency, status }} raw order object
   */
  async createOrder({ amountPaise, receipt, notes }) {
    assertConfigured();
    if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
      throw new ApiError(400, "Payment amount must be a positive integer number of paisa.");
    }
    return razorpayFetch("/orders", {
      method: "POST",
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: receipt || `medicure-${Date.now()}`,
        notes: notes || {},
        payment_capture: 1, // auto-capture on payment success
      }),
    });
  },

  /**
   * Fetch a payment from Razorpay to confirm status + amount independently of
   * anything the browser claims. Never trusts the checkout callback alone.
   */
  async fetchPayment(razorpayPaymentId) {
    assertConfigured();
    return razorpayFetch(`/payments/${razorpayPaymentId}`);
  },

  /**
   * Verify the checkout handler signature:
   *   HMAC_SHA256(`${order_id}|${payment_id}`, key_secret) === signature
   */
  verifyCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature }) {
    assertConfigured();
    const expected = crypto
      .createHmac("sha256", config.razorpay.keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest("hex");
    return safeEqual(expected, signature);
  },

  /**
   * Verify a webhook signature over the RAW request body:
   *   HMAC_SHA256(rawBody, webhook_secret) === x-razorpay-signature
   */
  verifyWebhookSignature(rawBody, signature) {
    if (!config.razorpay.webhookSecret) {
      throw new ApiError(503,
        "RAZORPAY_WEBHOOK_SECRET is not configured — webhook events cannot be verified."
      );
    }
    const expected = crypto
      .createHmac("sha256", config.razorpay.webhookSecret)
      .update(rawBody)
      .digest("hex");
    return safeEqual(expected, signature);
  },

  /** Log-only helper: secrets must never appear in logs. */
  logFailure(stage, err) {
    logger.error(
      `[razorpayService] ${stage} failed — status: ${err?.status ?? "?"}, ` +
      `message: ${err?.message ?? "?"}`
    );
  },
};
