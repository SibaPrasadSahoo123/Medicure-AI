import mongoose from "mongoose";

const caregiverSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    relation: { type: String },
    authorisedFields: {
      type: [String],
      enum: ["medications", "schedules", "status_notes", "photos", "vitals"],
      default: [],
    },
    consentId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientConsent", required: true },
    status: { type: String, enum: ["active", "revoked", "expired"], default: "active" },
    revokedAt: { type: Date },
  },
  { timestamps: true }
);

export const Caregiver = mongoose.model("Caregiver", caregiverSchema);
