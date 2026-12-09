import mongoose from "mongoose";

const labResultSchema = new mongoose.Schema(
  {
    labOrderId: { type: mongoose.Schema.Types.ObjectId, ref: "LabOrder", required: true, unique: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
    resultFileUrl: { type: String },
    resultData: { type: mongoose.Schema.Types.Mixed },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    verifiedAt: { type: Date },
    status: {
      type: String,
      enum: ["pending", "verified", "sent_to_doctor", "reviewed"],
      default: "pending",
    },
    doctorReviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    doctorReviewedAt: { type: Date },
  },
  { timestamps: true }
);

export const LabResult = mongoose.model("LabResult", labResultSchema);
