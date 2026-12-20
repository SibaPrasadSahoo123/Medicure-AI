/**
 * Medicure AI — Commission allocation service
 * =============================================
 * Called ONLY after a payment is confirmed as captured (via
 * verify-payment or the payment.captured webhook). Creates a
 * CommissionAllocation ledger entry that records exactly how the
 * consultation fee is split between the platform, the hospital and
 * the doctor, using the applicable CommissionSettings rule.
 *
 * ROUTE STATUS
 *   Razorpay Route (automatic bank transfers) is architecturally
 *   supported but deliberately disabled (routeEnabled = false) until
 *   the merchant account has Route product activation and all recipient
 *   linked accounts complete their KYC verification. Until then every
 *   allocation is recorded in the ledger with transferStatus =
 *   "not_applicable" for manual settlement.
 *
 *   To enable Route:
 *     1. Apply for Route at dashboard.razorpay.com → Products → Route.
 *     2. Create linked accounts for each hospital and doctor via the
 *        Razorpay Linked Account API.
 *     3. Set routeEnabled = true in CommissionSettings.
 *     4. Populate hospitalLinkedAccountId / doctorLinkedAccountId on
 *        the Hospital and Doctor models respectively.
 *   After those steps this service will automatically initiate Route
 *   transfers on capture.
 */

import { CommissionSettings }  from "../models/CommissionSettings.js";
import { CommissionAllocation } from "../models/CommissionAllocation.js";
import { Doctor }              from "../models/Doctor.js";
import { logger }              from "../utils/logger.js";

// ── Helpers ───────────────────────────────────────────────────────────────

/**
 * Resolve the applicable CommissionSettings rule for a hospital.
 * Hospital-specific rule wins; falls back to the global default.
 * If no document exists at all, returns a sensible default without DB write.
 */
async function resolveRule(hospitalId) {
  // Hospital-specific first
  const specific = hospitalId
    ? await CommissionSettings.findOne({ hospitalId }).lean()
    : null;
  if (specific) return specific;

  // Global default
  const global = await CommissionSettings.findOne({ hospitalId: null }).lean();
  if (global) return global;

  // Fallback: 10 / 15 / 75 (never persisted — just used for this allocation)
  return { platformPct: 10, hospitalPct: 15, doctorPct: 75, routeEnabled: false };
}

function paise(rupees) {
  return Math.round(Number(rupees) * 100);
}
function inr(paiseAmount) {
  return Number((paiseAmount / 100).toFixed(2));
}

// ── Route transfer (stub — enabled only when routeEnabled = true) ─────────

/**
 * Initiate Razorpay Route transfers.
 * This is a STUB that logs the intended transfers but does NOT call the
 * Razorpay Transfers API until the account has Route activated and the
 * recipient linked accounts are KYC-verified.
 *
 * To activate:
 *   • Apply for Route product via Razorpay Dashboard → Products.
 *   • Replace this function body with real Razorpay Transfer API calls.
 *   • Store the resulting transfer ids in the allocation document.
 */
async function initiateRouteTransfers(allocation, settings) {
  if (!settings.routeEnabled) {
    allocation.transferStatus = "not_applicable";
    logger.info(
      `[commission] Route disabled — allocation ${allocation._id} recorded ` +
      `for manual settlement. ` +
      `Hospital: ₹${allocation.hospitalAmountInr}, ` +
      `Doctor: ₹${allocation.doctorAmountInr}`
    );
    return;
  }

  // ── TODO: uncomment and complete when Route is activated ──────────────
  //
  // const razorpay = getRazorpayClient(); // Basic-auth client
  //
  // try {
  //   allocation.transferStatus = "processing";
  //
  //   // Hospital transfer
  //   if (allocation.hospitalAmountPaise > 0 && hospitalLinkedAccountId) {
  //     const ht = await razorpay.post("/transfers", {
  //       account: hospitalLinkedAccountId,
  //       amount: allocation.hospitalAmountPaise,
  //       currency: "INR",
  //       source: `pay_${allocation.paymentId.razorpayPaymentId}`,
  //       notes: { type: "hospital_commission", allocationId: String(allocation._id) },
  //     });
  //     allocation.hospitalTransferId = ht.id;
  //   }
  //
  //   // Doctor transfer
  //   if (allocation.doctorAmountPaise > 0 && doctorLinkedAccountId) {
  //     const dt = await razorpay.post("/transfers", {
  //       account: doctorLinkedAccountId,
  //       amount: allocation.doctorAmountPaise,
  //       currency: "INR",
  //       source: `pay_${allocation.paymentId.razorpayPaymentId}`,
  //       notes: { type: "doctor_fee", allocationId: String(allocation._id) },
  //     });
  //     allocation.doctorTransferId = dt.id;
  //   }
  //
  //   allocation.transferStatus = "processed";
  // } catch (err) {
  //   allocation.transferStatus = "failed";
  //   allocation.transferError  = err?.message?.slice(0, 300);
  //   logger.error("[commission] Route transfer failed:", err?.message);
  // }
  //
  // ── END TODO ─────────────────────────────────────────────────────────
}

// ── Public API ────────────────────────────────────────────────────────────

/**
 * createAllocation — called once per captured payment.
 * Idempotent: if an allocation already exists for this payment it is returned
 * unchanged (safe under webhook retries / duplicate verify-payment calls).
 */
export const commissionService = {
  async createAllocation({ payment, appointmentId, doctorUserId }) {
    // Idempotency guard
    const existing = await CommissionAllocation.findOne({ paymentId: payment._id });
    if (existing) {
      logger.info(`[commission] Allocation already exists for payment ${payment._id} — skipping.`);
      return existing;
    }

    const rule = await resolveRule(payment.hospitalId);

    const gross = payment.amount; // paisa
    const platformP = Math.round((rule.platformPct / 100) * gross);
    const hospitalP = Math.round((rule.hospitalPct  / 100) * gross);
    const doctorP   = gross - platformP - hospitalP; // remainder avoids floating-point drift

    const allocation = await CommissionAllocation.create({
      paymentId:            payment._id,
      appointmentId:        appointmentId ?? null,
      patientId:            payment.patientId,
      hospitalId:           payment.hospitalId,
      doctorId:             doctorUserId,
      grossAmountPaise:     gross,
      platformPct:          rule.platformPct,
      hospitalPct:          rule.hospitalPct,
      doctorPct:            rule.doctorPct,
      platformAmountPaise:  platformP,
      hospitalAmountPaise:  hospitalP,
      doctorAmountPaise:    doctorP,
      platformAmountInr:    inr(platformP),
      hospitalAmountInr:    inr(hospitalP),
      doctorAmountInr:      inr(doctorP),
      transferStatus:       "pending",
      settingsSnapshot:     rule,
    });

    // Attempt Route transfers (no-op until Route is activated).
    await initiateRouteTransfers(allocation, rule);
    await allocation.save();

    logger.info(
      `[commission] Allocation created for payment ${payment._id}: ` +
      `platform ₹${allocation.platformAmountInr}, ` +
      `hospital ₹${allocation.hospitalAmountInr}, ` +
      `doctor ₹${allocation.doctorAmountInr}`
    );

    return allocation;
  },

  /** Summary totals for a date range — used by admin dashboard. */
  async summary({ hospitalId, doctorId, from, to } = {}) {
    const match = {};
    if (hospitalId) match.hospitalId = hospitalId;
    if (doctorId)   match.doctorId   = doctorId;
    if (from || to) {
      match.createdAt = {};
      if (from) match.createdAt.$gte = new Date(from);
      if (to)   match.createdAt.$lte = new Date(to);
    }

    const agg = await CommissionAllocation.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalGrossInr:    { $sum: { $divide: ["$grossAmountPaise",   100] } },
          totalPlatformInr: { $sum: "$platformAmountInr" },
          totalHospitalInr: { $sum: "$hospitalAmountInr" },
          totalDoctorInr:   { $sum: "$doctorAmountInr" },
          count:            { $sum: 1 },
        },
      },
    ]);
    return agg[0] ?? {
      totalGrossInr: 0, totalPlatformInr: 0,
      totalHospitalInr: 0, totalDoctorInr: 0, count: 0,
    };
  },
};
