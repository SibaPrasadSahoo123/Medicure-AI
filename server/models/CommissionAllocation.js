import mongoose from "mongoose";

/**
 * CommissionAllocation — per-payment ledger entry.
 *
 * Created when a payment is captured (via verify-payment or webhook).
 * Records exactly how the consultation fee was split between the platform,
 * the hospital, and the doctor.
 *
 * transferStatus tracks whether a Razorpay Route transfer has been initiated.
 * When routeEnabled is false this stays "not_applicable" and manual
 * settlement is performed outside the platform.
 */
const commissionAllocationSchema = new mongoose.Schema(
  {
    paymentId:   { type: mongoose.Schema.Types.ObjectId, ref: "Payment", required: true, unique: true, index: true },
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", index: true },
    patientId:   { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    hospitalId:  { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
    doctorId:    { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },

    // Gross amount collected from patient — in PAISA.
    grossAmountPaise: { type: Number, required: true, min: 0 },

    // Applied rates (snapshot of the rule at capture time).
    platformPct: { type: Number, required: true },
    hospitalPct: { type: Number, required: true },
    doctorPct:   { type: Number, required: true },

    // Calculated amounts — in PAISA.
    platformAmountPaise: { type: Number, required: true, min: 0 },
    hospitalAmountPaise: { type: Number, required: true, min: 0 },
    doctorAmountPaise:   { type: Number, required: true, min: 0 },

    // Convenience INR fields (amount / 100, stored for fast reporting).
    platformAmountInr: { type: Number, required: true },
    hospitalAmountInr: { type: Number, required: true },
    doctorAmountInr:   { type: Number, required: true },

    // Razorpay Route transfer IDs (populated when Route is enabled & transfer sent).
    hospitalTransferId: { type: String },
    doctorTransferId:   { type: String },

    transferStatus: {
      type: String,
      enum: ["not_applicable", "pending", "processing", "processed", "failed", "reversed"],
      default: "not_applicable",
      index: true,
    },
    transferError: { type: String },

    settingsSnapshot: { type: mongoose.Schema.Types.Mixed }, // CommissionSettings doc at capture time
  },
  { timestamps: true }
);

commissionAllocationSchema.index({ hospitalId: 1, createdAt: -1 });
commissionAllocationSchema.index({ doctorId:   1, createdAt: -1 });

export const CommissionAllocation = mongoose.model("CommissionAllocation", commissionAllocationSchema);
