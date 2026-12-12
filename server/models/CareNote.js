import mongoose from "mongoose";

/**
 * CareNote — a status update/observation written by a caregiver about a patient.
 * Maps to 8.3 "care status update".
 */
const careNoteSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    caregiverId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    consentId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientConsent", required: true },
    note: { type: String, required: true, trim: true, maxlength: 2000 },
    category: {
      type: String,
      enum: ["general", "medication", "vitals", "behaviour", "nutrition", "other"],
      default: "general",
    },
    // Optional vitals snapshot
    vitals: {
      temperature: { type: String },
      bloodPressure: { type: String },
      pulse: { type: String },
      oxygenSaturation: { type: String },
    },
    isVisibleToDoctor: { type: Boolean, default: true },
  },
  { timestamps: true }
);

careNoteSchema.index({ patientId: 1, createdAt: -1 });

export const CareNote = mongoose.model("CareNote", careNoteSchema);
