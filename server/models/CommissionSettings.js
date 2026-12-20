import mongoose from "mongoose";

/**
 * CommissionSettings — platform-wide or hospital-specific revenue split rules.
 *
 * Split: platformPct + hospitalPct + doctorPct must sum to exactly 100.
 * When a hospital-specific override exists (`hospitalId` is set) it takes
 * precedence over the global default (`hospitalId` is null).
 *
 * These percentages affect the internal accounting ledger only. They are
 * never shown directly to patients — patients always see the flat
 * consultation fee agreed with the doctor.
 *
 * Razorpay Route automatic transfers:
 *   routeEnabled — only flip this to true once your Razorpay account has
 *   Route product activated AND the linked accounts are KYC-verified.
 *   Until then, transfers are recorded in the CommissionAllocation ledger
 *   for manual settlement and Route is NOT called.
 */
const commissionSettingsSchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", default: null },

    platformPct: { type: Number, required: true, min: 0, max: 100, default: 10 },
    hospitalPct: { type: Number, required: true, min: 0, max: 100, default: 15 },
    doctorPct:   { type: Number, required: true, min: 0, max: 100, default: 75 },

    // Razorpay Route — disabled until account is activated and KYC complete.
    routeEnabled: { type: Boolean, default: false },

    effectiveFrom: { type: Date, default: Date.now },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    notes: { type: String },
  },
  { timestamps: true }
);

commissionSettingsSchema.pre("validate", function (next) {
  const sum = (this.platformPct || 0) + (this.hospitalPct || 0) + (this.doctorPct || 0);
  if (Math.round(sum) !== 100) {
    return next(new Error(`Commission percentages must sum to 100 (got ${sum.toFixed(2)})`));
  }
  next();
});

// Unique: one active rule per hospitalId (null = global).
commissionSettingsSchema.index({ hospitalId: 1 }, { unique: true });

export const CommissionSettings = mongoose.model("CommissionSettings", commissionSettingsSchema);
