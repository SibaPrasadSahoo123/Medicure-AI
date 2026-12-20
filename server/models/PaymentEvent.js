import mongoose from "mongoose";

/**
 * Medicure AI — Payment webhook events (Razorpay)
 * =================================================
 * Raw-body webhook ledger. `razorpayEventId` is unique so the same webhook
 * event (or a replay of it) can never be processed twice — inserts fail with
 * a duplicate-key error which the controller treats as a no-op success.
 *
 * PHI note: only event type, ids and processing status are persisted. No
 * patient medical content from the webhook payload is stored.
 */

const paymentEventSchema = new mongoose.Schema(
  {
    razorpayEventId: { type: String, required: true, unique: true, index: true },
    eventType:       { type: String, required: true, index: true }, // payment.captured | payment.failed | refund.processed …
    paymentId:       { type: mongoose.Schema.Types.ObjectId, ref: "Payment", index: true },
    processingStatus: {
      type: String,
      enum: ["processed", "ignored", "error"],
      default: "processed",
    },
    note: { type: String },
  },
  { timestamps: true }
);

export const PaymentEvent = mongoose.model("PaymentEvent", paymentEventSchema);
