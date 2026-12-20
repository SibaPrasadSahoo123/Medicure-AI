/**
 * Medicure AI — Payments service (Razorpay)
 * =========================================
 * Client half of the payment flow. Security notes:
 *  - Only the PUBLIC Razorpay key id is ever handled here (it comes from
 *    GET /payments/config). Key secrets live exclusively on the server.
 *  - Amounts are computed server-side; this module never sends an amount.
 *  - Checkout success is treated as PROVISIONAL: every success callback goes
 *    straight to POST /payments/verify, and only that server response
 *    (HMAC-verified) unlocks the paid state in the UI.
 */
import { get, post } from "./api";
import type {
  Payment,
  PaymentOrderResult,
  PaymentVerifyResult,
  PaymentsConfig,
  ListResponse,
} from "@/types";

export const paymentsService = {
  /** Public checkout configuration (public key id + configured flag only). */
  config: () => get<PaymentsConfig>("/payments/config"),

  /**
   * Ask the backend to create a Razorpay order for a payable service.
   * The server derives the amount from trusted records (Doctor fee / Invoice
   * total) and returns only what checkout needs.
   */
  createOrder: (body: {
    serviceType: "appointment" | "invoice" | "lab" | "pharmacy";
    serviceRefId?: string;
    patientId?: string;
    appointment?: {
      doctorId: string;
      hospitalId: string;
      departmentId?: string;
      slot: { date: string; startTime: string; endTime: string };
      reason?: string;
      concernText?: string;
    };
  }) => post<PaymentOrderResult>("/payments/create-order", body),

  /** Server-side signature verification — the only path to a paid state. */
  verify: (body: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => post<PaymentVerifyResult>("/payments/verify", body),

  /** Payment history (patients see their own; admins see scoped/all). */
  list: (params?: Record<string, unknown>) =>
    get<ListResponse<Payment>>("/payments", params),

  /** Single payment — receipt data. */
  get: (id: string) =>
    get<{ success: boolean; payment: Payment; patient: { _id: string; name: string; email?: string } }>(
      `/payments/${id}`
    ),
};

// ─── Razorpay Checkout loader ──────────────────────────────────────────────

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: (payload: unknown) => void) => void;
}

interface RazorpayOptions {
  key: string;
  order_id?: string;
  amount?: number; // paisa
  currency?: string;
  name?: string;
  description?: string;
  image?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  notes?: Record<string, string>;
  theme?: { color?: string };
  handler?: (response: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => void;
  modal?: { ondismiss?: () => void };
}

interface RazorpayCtor {
  new (options: RazorpayOptions): RazorpayInstance;
}

declare global {
  interface Window {
    Razorpay?: RazorpayCtor;
  }
}

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";
let checkoutPromise: Promise<RazorpayCtor> | null = null;

function loadCheckout(): Promise<RazorpayCtor> {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (checkoutPromise) return checkoutPromise;
  checkoutPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = CHECKOUT_SRC;
    s.async = true;
    s.onload = () => {
      if (window.Razorpay) resolve(window.Razorpay);
      else reject(new Error("Razorpay checkout failed to initialise."));
    };
    s.onerror = () => reject(new Error("Could not reach Razorpay. Check your internet connection and retry."));
    document.body.appendChild(s);
  });
  return checkoutPromise;
}

export interface CheckoutArgs {
  keyId: string;
  orderId: string;
  amountPaise: number;
  currency?: string;
  description?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  onSuccess: (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => void;
  onDismiss?: () => void;
}

/** Open Razorpay Checkout for an already-created server order. */
export async function startRazorpayCheckout(args: CheckoutArgs): Promise<void> {
  const Razorpay = await loadCheckout();
  const rzp = new Razorpay({
    key: args.keyId,
    order_id: args.orderId,
    amount: args.amountPaise,
    currency: args.currency ?? "INR",
    name: "Medicure AI",
    description: args.description ?? "Healthcare services",
    theme: { color: "#0f766e" },
    prefill: args.prefill,
    handler: args.onSuccess,
    modal: { ondismiss: args.onDismiss },
  });
  rzp.on("payment.failed", () => {
    /* surfaced through verify / retry in the calling page */
  });
  rzp.open();
}
