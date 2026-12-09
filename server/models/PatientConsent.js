import mongoose from "mongoose";

const patientConsentSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    grantedToType: {
      type: String,
      enum: ["hospital", "doctor", "caregiver", "lab", "pharmacy"],
      required: true,
    },
    grantedToId: { type: mongoose.Schema.Types.ObjectId }, // User (doctor/caregiver) or Hospital
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital" },
    role: { type: String }, // scoped role for the grantee
    purpose: { type: String, required: true },
    scope: {
      type: [String],
      enum: ["appointments", "records", "prescriptions", "lab_results", "photos"],
      default: [],
    },
    status: { type: String, enum: ["active", "revoked", "expired"], default: "active", index: true },
    grantedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
    revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

patientConsentSchema.index({ patientId: 1, status: 1, expiresAt: 1 });

export const PatientConsent = mongoose.model("PatientConsent", patientConsentSchema);
