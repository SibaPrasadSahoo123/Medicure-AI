import mongoose from "mongoose";

/**
 * Medicure AI — Payment (Razorpay)
 * =================================
 * One document per Razorpay order created for a payable Medicure service
 * (appointment consultation fee, hospital bill / lab invoice / pharmacy
 * invoice). Amounts are stored in PAISA (integer) exactly as Razorpay
 * requires, with `amountInr` kept for convenience when rendering receipts.
 *
 * SECURITY CONTRACT
 *  - `amount` is ALWAYS computed server-side from trusted records
 *    (Doctor.consultationFee or Invoice.totalAmount). It is never read from
 *    the client request body.
 *  - Status transitions are driven ONLY by server-side verification
 *    (HMAC signature check + Razorpay API confirmation + webhook events).
 *    The frontend success callback alone NEVER flips this status.
 *  - `razorpayPaymentId` is unique-and-sparse so replaying the same payment
 *    can never attach itself to two documents (idempotency).
 */

const paymentSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", index: true },

    // Razorpay references
    razorpayOrderId:   { type: String, required: true, unique: true, index: true },
    razorpayPaymentId: { type: String, index: true, unique: true, sparse: true },
    receiptNumber:     { type: String, index: true },

    // Money — stored in paisa (INR * 100), integer only.
    amount:    { type: Number, required: true, min: 0 },
    currency:  { type: String, default: "INR" },

    status: {
      type: String,
      enum: ["created", "pending", "authorized", "captured", "failed", "refunded"],
      default: "created",
      index: true,
    },
    paymentMethod: { type: String },   // e.g. card / netbanking / upi (from Razorpay)
    failureReason: { type: String },

    // What was paid for
    serviceType: {
      type: String,
      enum: ["appointment", "invoice", "lab", "pharmacy"],
      required: true,
      index: true,
    },
    serviceRefId: { type: mongoose.Schema.Types.ObjectId, index: true }, // Appointment / Invoice id
    serviceName: { type: String },   // human label for receipts

    // Idempotency key deduplicating create-order calls for the same target
    serviceKey: { type: String, index: true },

    meta: {
      type: mongoose.Schema.Types.Mixed, // appointment draft payload, razorpay raw payload summaries
    },
  },
  { timestamps: true }
);

// Fast "latest attempt for this service" lookups (partial filter keeps them small).
paymentSchema.index({ serviceType: 1, serviceRefId: 1, createdAt: -1 });
paymentSchema.index({ patientId: 1, createdAt: -1 });

/** Auto-generate a human-readable receipt number before first save. */
paymentSchema.pre("save", async function (next) {
  if (!this.receiptNumber) {
    const count = await this.constructor.countDocuments({});
    const year = new Date().getFullYear();
    this.receiptNumber = `RCPT-${year}-${String(count + 1).padStart(6, "0")}`;
  }
  next();
});

export const Payment = mongoose.model("Payment", paymentSchema);
