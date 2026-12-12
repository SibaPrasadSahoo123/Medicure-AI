import mongoose from "mongoose";

const mismatchSchema = new mongoose.Schema(
  {
    field:    { type: String },
    detected: { type: String },
    expected: { type: String },
    message:  { type: String },
    severity: { type: String, enum: ["info", "warning", "critical"], default: "warning" },
  },
  { _id: false }
);

const photoReviewSchema = new mongoose.Schema(
  {
    patientId:   { type: mongoose.Schema.Types.ObjectId, ref: "User",          required: true, index: true },
    caregiverId: { type: mongoose.Schema.Types.ObjectId, ref: "User",          required: true },
    consentId:   { type: mongoose.Schema.Types.ObjectId, ref: "PatientConsent", required: true },
    fileUrl:     { type: String, required: true },
    mimeType:    { type: String },
    fileSize:    { type: Number },
    title:       { type: String, trim: true },
    extractedText:     { type: String },
    detectedMedicine:  { type: String },
    detectedStrength:  { type: String },
    prescriptionItemId: { type: mongoose.Schema.Types.ObjectId, ref: "PrescriptionItem" },
    expectedMedicine:  { type: String },
    expectedStrength:  { type: String },
    hasMismatch:  { type: Boolean, default: false, index: true },
    mismatches:   { type: [mismatchSchema], default: [] },
    aiDisclaimer: { type: String },
    reviewStatus: {
      type: String,
      enum: ["pending", "resolved", "escalated"],
      default: "pending",
      index: true,
    },
    reviewedBy:  { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reviewNote:  { type: String },
    reviewedAt:  { type: Date },
  },
  { timestamps: true }
);

photoReviewSchema.index({ patientId: 1, hasMismatch: 1, reviewStatus: 1 });
photoReviewSchema.index({ caregiverId: 1, createdAt: -1 });

export const PhotoReview = mongoose.model("PhotoReview", photoReviewSchema);
