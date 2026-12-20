/**
 * Medicure AI — Payment controller (Razorpay)
 * ===========================================
 * Server-side payment lifecycle for four services:
 *   A. appointment  — consultation fee charged at booking time
 *   B. invoice      — hospital bill (any type) payable from My Bills
 *   C. lab          — laboratory test invoice (Invoice.type === "lab")
 *   D. pharmacy     — pharmacy medicine invoice (Invoice.type === "pharmacy")
 *
 * Money handling rules enforced here and nowhere else:
 *   1. Amounts are ALWAYS derived from trusted DB records
 *      (Doctor.consultationFee / Invoice.totalAmount). The request body can
 *      never carry an amount.
 *   2. A payment is marked successful ONLY after the Razorpay checkout
 *      HMAC signature verifies (and, when reachable, the Razorpay API
 *      confirms order id, amount and status). The browser's success callback
 *      alone is never sufficient.
 *   3. Webhooks verify the raw-body HMAC with RAZORPAY_WEBHOOK_SECRET and are
 *      de-duplicated through the unique PaymentEvent ledger.
 *   4. Service fulfilment (confirming appointments, marking invoices paid) is
 *      idempotent — replays and duplicate events cannot double-apply.
 *   5. Patients can only ever create/see payments for their own account;
 *      hospital admins are scoped to their hospital; super admins see all.
 */

import { Payment } from "../models/Payment.js";
import { PaymentEvent } from "../models/PaymentEvent.js";
import { Appointment } from "../models/Appointment.js";
import { Invoice } from "../models/Invoice.js";
import { Doctor } from "../models/Doctor.js";
import { Notification } from "../models/Notification.js";
import { User } from "../models/User.js";
import { razorpayService } from "../services/razorpayService.js";
import { commissionService } from "../services/commissionService.js";
import { auditService } from "../services/auditService.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate } from "../utils/paginate.js";
import { logger } from "../utils/logger.js";

const CURRENCY = "INR";
const REUSE_WINDOW_MS = 15 * 60 * 1000; // reuse a live order created < 15 min ago
const ACTIVE_STATUSES = ["created", "pending", "authorized"];

const toPaise = (rupees) => Math.round(Number(rupees || 0) * 100);

// ─── Helpers ─────────────────────────────────────────────────────────────

/** Resolve who the payment is for (patients pay for themselves; admins may act for a patient). */
async function resolveOwner(req) {
  if (req.user.role === "patient") return req.user._id;
  if (["hospital_admin", "super_admin"].includes(req.user.role)) {
    const patientId = req.body.patientId;
    const owner = patientId ? await User.findById(patientId) : null;
    if (!owner || owner.role !== "patient") {
      throw ApiError.badRequest("patientId must reference a patient account.");
    }
    return owner._id;
  }
  throw ApiError.forbidden("Only patients (or administrators) may create payments.");
}

/** Prevent double-booking of the same doctor slot. */
async function assertSlotAvailable({ doctorUserId, hospitalId, slot }) {
  const dayStart = new Date(slot.date);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  const clash = await Appointment.findOne({
    doctorId: doctorUserId,
    hospitalId,
    "slot.date": { $gte: dayStart, $lt: dayEnd },
    "slot.startTime": slot.startTime,
    status: { $ne: "cancelled" },
  });
  if (clash) {
    throw ApiError.conflict(
      "This time slot has just been taken by another patient. Please pick a different slot."
    );
  }
}

/** Load a payable invoice for this patient. */
async function loadPayableInvoice({ invoiceId, patientId, expectedType }) {
  const invoice = await Invoice.findById(invoiceId);
  if (!invoice) throw ApiError.notFound("Invoice not found.");
  if (String(invoice.patientId) !== String(patientId)) {
    throw ApiError.forbidden("You can only pay your own bills.");
  }
  if (expectedType && invoice.type !== expectedType) {
    throw ApiError.badRequest(`This invoice is not a ${expectedType} invoice.`);
  }
  if (invoice.status === "paid") throw ApiError.conflict("This bill is already paid.");
  if (!["pending", "unpaid"].includes(invoice.status)) {
    throw ApiError.badRequest(`This bill cannot be paid while its status is "${invoice.status}".`);
  }
  if (!(invoice.totalAmount > 0)) {
    throw ApiError.badRequest("This bill has a zero payable amount.");
  }
  return invoice;
}

/** Reuse an unresolved recent payment attempt for the same target (idempotency). */
async function findReusablePayment(serviceKey) {
  const recent = await Payment.findOne({
    serviceKey,
    createdAt: { $gte: new Date(Date.now() - REUSE_WINDOW_MS) },
  }).sort({ createdAt: -1 });
  if (!recent) return null;
  if (recent.status === "captured") return { paid: recent };
  if (ACTIVE_STATUSES.includes(recent.status)) return { reusable: recent };
  return null;
}

/**
 * Fulfil the paid service. Idempotent — safe under duplicate verifies,
 * webhook replays and concurrent requests.
 */
async function fulfillService(payment, { via = "verify" } = {}) {
  if (payment.serviceType === "appointment") {
    const draft = payment.meta?.appointmentDraft;
    if (!draft) throw new ApiError(500, "Payment record is missing its appointment draft.");

    const existingAppt = payment.serviceRefId
      ? await Appointment.findById(payment.serviceRefId)
      : null;
    if (existingAppt) return existingAppt; // already fulfilled

    await assertSlotAvailable({
      doctorUserId: draft.doctorId,
      hospitalId: draft.hospitalId,
      slot: draft.slot,
    });

    const appt = await Appointment.create({
      patientId: payment.patientId,
      doctorId: draft.doctorId,
      hospitalId: draft.hospitalId,
      departmentId: draft.departmentId,
      slot: draft.slot,
      reason: draft.reason,
      concernText: draft.concernText,
      status: "confirmed", // verified payment ⇒ confirmed appointment
      createdBy: payment.patientId,
    });

    payment.serviceRefId = appt._id;
    await payment.save();

    // ── Commission allocation (idempotent — safe on webhook replay) ───────
    try {
      await commissionService.createAllocation({
        payment,
        appointmentId: appt._id,
        doctorUserId:  draft.doctorId,
      });
    } catch (commErr) {
      // Allocation failure must never roll back a confirmed payment.
      logger.error("[paymentController] commission allocation failed:", commErr?.message ?? commErr);
    }

    await Notification.create({
      userId: draft.doctorId,
      type: "appointment.new",
      title: "New paid appointment booked",
      message: `Appointment confirmed for ${draft.slot?.date} ${draft.slot?.startTime} (fee paid online).`,
      link: "/app/doctor/queue",
    });
    await Notification.create({
      userId: payment.patientId,
      type: "payment.success",
      title: "Payment successful — appointment confirmed",
      message: `Your consultation fee was received. Receipt ${payment.receiptNumber}.`,
      link: "/app/patient/bills",
    });
    return appt;
  }

  // invoice / lab / pharmacy fulfilment — mark the invoice paid.
  const invoice = await Invoice.findById(payment.serviceRefId);
  if (!invoice) throw ApiError.notFound("Paid invoice no longer exists.");
  if (invoice.status !== "paid") {
    invoice.status = "paid";
    invoice.paidAt = new Date();
    invoice.notes = `${invoice.notes ? `${invoice.notes} · ` : ""}Paid online via Razorpay (${payment.razorpayPaymentId}, receipt ${payment.receiptNumber}).`;
    await invoice.save();

    await Notification.create({
      userId: payment.patientId,
      type: "payment.success",
      title: `Payment successful — ${payment.serviceType === "lab" ? "lab test" : payment.serviceType === "pharmacy" ? "pharmacy order" : "bill"} settled`,
      message: `₹${(payment.amount / 100).toFixed(2)} received. Receipt ${payment.receiptNumber}.`,
      link: "/app/patient/bills",
    });
  }
  return invoice;
}

function serializePayment(payment) {
  return {
    _id: payment._id,
    receiptNumber: payment.receiptNumber,
    patientId: payment.patientId,
    razorpayOrderId: payment.razorpayOrderId,
    razorpayPaymentId: payment.razorpayPaymentId,
    amount: payment.amount,             // paisa
    amountInr: Number((payment.amount / 100).toFixed(2)),
    currency: payment.currency,
    status: payment.status,
    paymentMethod: payment.paymentMethod,
    failureReason: payment.failureReason,
    serviceType: payment.serviceType,
    serviceRefId: payment.serviceRefId,
    serviceName: payment.serviceName,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
  };
}

// ─── Public checkout configuration (public key id only) ───────────────────

export const getConfig = (_req, res) => {
  res.json({
    success: true,
    configured: razorpayService.isConfigured(),
    keyId: razorpayService.getPublicKeyId(), // public — required by Razorpay checkout
    currency: CURRENCY,
  });
};

// ─── 1. create-order ───────────────────────────────────────────────────────

export const createOrder = async (req, res, next) => {
  try {
    if (!razorpayService.isConfigured()) {
      throw ApiError.serviceUnavailable(
        "Razorpay is not configured on this server. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET " +
        "in server/.env (test keys are fine), then restart the backend. No payment is simulated."
      );
    }

    const patientId = await resolveOwner(req);
    const { serviceType, serviceRefId, appointment } = req.body;

    let amountPaise;
    let serviceKey;
    let serviceName;
    let hospitalId;
    let meta = {};

    if (serviceType === "appointment") {
      // ── A. Appointment consultation fee ────────────────────────────
      const draft = appointment;
      if (!draft?.doctorId || !draft?.hospitalId || !draft?.slot?.date || !draft?.slot?.startTime) {
        throw ApiError.badRequest("Appointment details (doctorId, hospitalId, slot) are required.");
      }
      const doctor = await Doctor.findOne({
        userId: draft.doctorId,
        hospitalId: draft.hospitalId,
      });
      if (!doctor) throw ApiError.notFound("Doctor not found in this hospital.");
      if (doctor.status !== "active") throw ApiError.badRequest("This doctor is not currently accepting bookings.");

      const feeRupees = Number(doctor.consultationFee || 0);
      if (feeRupees <= 0) {
        // Free consultation — no payment order needed; the frontend books directly.
        return res.json({ success: true, free: true, amountInr: 0, currency: CURRENCY });
      }
      amountPaise = toPaise(feeRupees);
      hospitalId = draft.hospitalId;
      serviceName = `Consultation fee — ${draft.reason || "General consultation"}`;
      serviceKey = `appointment:${draft.doctorId}:${draft.slot.date}:${draft.slot.startTime}`;
      meta.appointmentDraft = draft;

      // Reject slot clashes BEFORE creating a payment order.
      await assertSlotAvailable({
        doctorUserId: draft.doctorId,
        hospitalId: draft.hospitalId,
        slot: draft.slot,
      });
    } else if (["invoice", "lab", "pharmacy"].includes(serviceType)) {
      // ── B/C/D. Hospital bill, lab test invoice, pharmacy invoice ─────
      if (!serviceRefId) throw ApiError.badRequest("serviceRefId (invoice id) is required.");
      const expectedType = serviceType === "invoice" ? null : serviceType;
      const invoice = await loadPayableInvoice({ invoiceId: serviceRefId, patientId, expectedType });
      amountPaise = toPaise(invoice.totalAmount);
      hospitalId = invoice.hospitalId;
      serviceName =
        invoice.invoiceNumber
          ? `${serviceType === "lab" ? "Lab test" : serviceType === "pharmacy" ? "Pharmacy" : "Hospital"} bill ${invoice.invoiceNumber}`
          : `${serviceType} bill`;
      serviceKey = `invoice:${invoice._id}`;
    } else {
      throw ApiError.badRequest("Unsupported serviceType.");
    }

    // ── Idempotency: reuse or short-circuit ──────────────────────────
    const prior = await findReusablePayment(serviceKey);
    if (prior?.paid) {
      return res.json({
        success: true,
        alreadyPaid: true,
        payment: serializePayment(prior.paid),
        amountInr: prior.paid.amount / 100,
        currency: CURRENCY,
      });
    }
    if (prior?.reusable?.razorpayOrderId) {
      return res.json({
        success: true,
        orderId: prior.reusable.razorpayOrderId,
        amount: prior.reusable.amount,
        amountInr: prior.reusable.amount / 100,
        currency: CURRENCY,
        keyId: razorpayService.getPublicKeyId(),
        reused: true,
      });
    }

    // ── Create the Razorpay order (server-side secret only) ──────────
    let order;
    try {
      order = await razorpayService.createOrder({
        amountPaise,
        receipt: `medicure-${serviceType}-${Date.now()}`,
        notes: { serviceType, patientId: String(patientId) },
      });
    } catch (err) {
      razorpayService.logFailure("createOrder", err);
      if (err.status === 401) {
        throw ApiError.serviceUnavailable(
          "Razorpay rejected the API credentials. Check RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET in server/.env."
        );
      }
      throw ApiError.badGateway("Could not create the payment order with Razorpay. Please retry.");
    }

    const payment = await Payment.create({
      patientId,
      hospitalId,
      razorpayOrderId: order.id,
      amount: amountPaise,
      currency: CURRENCY,
      status: "created",
      serviceType,
      serviceRefId: serviceType === "appointment" ? undefined : serviceRefId,
      serviceName,
      serviceKey,
      meta,
    });

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "payment.order.create",
      targetType: "payment",
      targetId: payment._id,
      hospitalId,
      meta: { serviceType, amount: amountPaise, razorpayOrderId: order.id },
    });

    res.status(201).json({
      success: true,
      orderId: order.id,
      amount: amountPaise,
      amountInr: amountPaise / 100,
      currency: CURRENCY,
      keyId: razorpayService.getPublicKeyId(),
      paymentId: payment._id,
    });
  } catch (err) {
    next(err);
  }
};

// ─── 2. verify-payment ─────────────────────────────────────────────────────

export const verifyPayment = async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    const payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id });
    if (!payment) throw ApiError.notFound("Unknown payment order.");

    // Ownership — a patient may verify only their own payment.
    if (req.user.role === "patient" && String(payment.patientId) !== String(req.user._id)) {
      throw ApiError.forbidden("Not your payment.");
    }

    // Idempotent — replays of a successful verification return the receipt.
    if (payment.status === "captured") {
      return res.json({ success: true, verified: true, alreadyVerified: true, payment: serializePayment(payment) });
    }

    // ── Signature gate: mandatory, never skipped ─────────────────────
    const signatureOk = razorpayService.verifyCheckoutSignature({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });
    if (!signatureOk) {
      payment.status = "failed";
      payment.failureReason = "Checkout signature verification failed.";
      await payment.save();
      await auditService.log({
        actorId: req.user._id, actorRole: req.user.role,
        action: "payment.verify.invalid_signature",
        targetType: "payment", targetId: payment._id,
      });
      throw ApiError.forbidden("Payment signature verification failed. The payment was NOT accepted.");
    }

    // ── Independent confirmation from Razorpay (when reachable) ──────
    let razorpayStatus = "captured"; // valid signature already proves checkout success
    let paymentMethod;
    try {
      const rp = await razorpayService.fetchPayment(razorpay_payment_id);
      if (String(rp.order_id) !== String(razorpay_order_id)) {
        throw ApiError.badRequest("Payment does not belong to this order.");
      }
      if (Number(rp.amount) !== Number(payment.amount) || rp.currency !== payment.currency) {
        payment.status = "failed";
        payment.failureReason = "Amount/currency mismatch vs. original order.";
        await payment.save();
        throw ApiError.badRequest("Payment amount does not match the original order.");
      }
      razorpayStatus = rp.status; // captured | authorized | failed | refunded
      paymentMethod = rp.method || rp.card?.network;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      // Network failure talking to Razorpay — signature remains authoritative.
      razorpayService.logFailure("fetchPayment", e);
    }

    if (!["captured", "authorized"].includes(razorpayStatus)) {
      payment.status = razorpayStatus === "failed" ? "failed" : razorpayStatus;
      payment.failureReason = `Razorpay status: ${razorpayStatus}`;
      await payment.save();
      throw ApiError.badRequest(`Payment is not successful (status: ${razorpayStatus}).`);
    }

    // ── Persist verified state, then fulfil the service ───────────────
    payment.razorpayPaymentId = razorpay_payment_id;
    payment.paymentMethod = paymentMethod || "razorpay_checkout";
    payment.status = razorpayStatus; // captured (normal) or authorized (held)
    payment.failureReason = undefined;
    await payment.save();

    const fulfilled = await fulfillService(payment, { via: "verify" });

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "payment.verify.success",
      targetType: "payment", targetId: payment._id,
      hospitalId: payment.hospitalId,
      meta: { razorpayPaymentId: razorpay_payment_id, serviceType: payment.serviceType },
    });

    res.json({
      success: true,
      verified: true,
      payment: serializePayment(payment),
      service: payment.serviceType === "appointment"
        ? { kind: "appointment", appointment: fulfilled }
        : { kind: "invoice", invoice: fulfilled },
    });
  } catch (err) {
    next(err);
  }
};

// ─── 3. razorpay-webhook (raw body — mounted before express.json) ──────────

export const razorpayWebhook = async (req, res) => {
  try {
    const rawBody = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : String(req.body ?? "");
    const signature = req.headers["x-razorpay-signature"];

    if (!razorpayService.isWebhookConfigured()) {
      return res.status(503).json({ success: false, message: "Webhook secret not configured." });
    }
    if (!signature || !razorpayService.verifyWebhookSignature(rawBody, signature)) {
      logger.warn("[payments] webhook signature verification failed — event rejected");
      return res.status(400).json({ success: false, message: "Invalid webhook signature." });
    }

    let event;
    try {
      event = JSON.parse(rawBody);
    } catch {
      return res.status(400).json({ success: false, message: "Unparseable webhook body." });
    }

    const eventType = event?.event;
    const entity = event?.payload?.payment?.entity;
    const refundEntity = event?.payload?.refund?.entity;
    const eventId = `${eventType}:${entity?.id ?? refundEntity?.id ?? Date.now()}`;

    // ── Duplicate event ledger (idempotency) ──────────────────────────
    let ledger;
    try {
      ledger = await PaymentEvent.create({ razorpayEventId: eventId, eventType });
    } catch {
      return res.json({ success: true, duplicate: true }); // already processed
    }

    try {
      if (!entity?.order_id) {
        ledger.processingStatus = "ignored";
        await ledger.save();
        return res.json({ success: true, ignored: true });
      }

      const payment = await Payment.findOne({ razorpayOrderId: entity.order_id });
      if (!payment) {
        ledger.processingStatus = "ignored";
        ledger.note = "No local payment for this order.";
        await ledger.save();
        return res.json({ success: true, ignored: true });
      }
      ledger.paymentId = payment._id;

      if (eventType === "payment.captured" || eventType === "payment.authorized") {
        if (payment.status !== "captured") {
          payment.razorpayPaymentId = payment.razorpayPaymentId || entity.id;
          payment.paymentMethod = entity.method || payment.paymentMethod;
          payment.status = eventType === "payment.captured" ? "captured" : "authorized";
          await payment.save();
          await fulfillService(payment, { via: "webhook" });
        }
      } else if (eventType === "payment.failed") {
        payment.razorpayPaymentId = payment.razorpayPaymentId || entity.id;
        payment.status = "failed";
        payment.failureReason = entity.error_description || "Payment failed at Razorpay.";
        await payment.save();
      } else if (eventType === "refund.processed" || eventType === "refund.updated") {
        payment.status = "refunded";
        await payment.save();
        const invoice = payment.serviceType !== "appointment" && payment.serviceRefId
          ? await Invoice.findById(payment.serviceRefId)
          : null;
        if (invoice) {
          invoice.status = "refunded";
          await invoice.save();
        }
      } else {
        ledger.processingStatus = "ignored";
        ledger.note = `Unhandled event type ${eventType}`;
        await ledger.save();
        return res.json({ success: true, ignored: true });
      }

      ledger.processingStatus = "processed";
      await ledger.save();
      res.json({ success: true });
    } catch (err) {
      ledger.processingStatus = "error";
      ledger.note = err?.message?.slice(0, 300);
      await ledger.save();
      logger.error("[payments] webhook processing error:", err?.message ?? "");
      // 200 keeps Razorpay from hammering retries for a transient internal issue
      // that verify-payment / reconciliation will also cover.
      res.json({ success: true, warning: "processed with internal warning" });
    }
  } catch (err) {
    logger.error("[payments] webhook fatal error:", err?.message ?? "");
    res.status(500).json({ success: false });
  }
};

// ─── 4. Payment history & receipts ────────────────────────────────────────

export const listPayments = async (req, res, next) => {
  try {
    const filter = {};

    if (req.user.role === "patient") {
      filter.patientId = req.user._id;
    } else if (req.user.role === "hospital_admin") {
      filter.hospitalId = req.user.hospitalId;
    } else if (req.user.role !== "super_admin") {
      throw ApiError.forbidden("Not authorised to list payments.");
    }

    if (req.query.status) filter.status = req.query.status;
    if (req.query.serviceType) filter.serviceType = req.query.serviceType;

    if (req.query.q) {
      const rx = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [
        { razorpayOrderId: rx },
        { razorpayPaymentId: rx },
        { receiptNumber: rx },
      ];
    }

    const result = await paginate(Payment, filter, {
      page: req.query.page,
      limit: req.query.limit,
      sort: "-createdAt",
      populate: [{ path: "patientId", select: "name email" }],
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getPayment = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id).populate("patientId", "name email");
    if (!payment) throw ApiError.notFound("Payment not found.");

    if (req.user.role === "patient" && String(payment.patientId?._id ?? payment.patientId) !== String(req.user._id)) {
      throw ApiError.forbidden("Not your payment.");
    }
    if (req.user.role === "hospital_admin" && String(payment.hospitalId) !== String(req.user.hospitalId)) {
      throw ApiError.forbidden("Payment belongs to another hospital.");
    }

    res.json({ success: true, payment: serializePayment(payment), patient: payment.patientId });
  } catch (err) {
    next(err);
  }
};
