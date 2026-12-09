import mongoose from "mongoose";

const labOrderSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
    consultationId: { type: mongoose.Schema.Types.ObjectId, ref: "Consultation" },
    testName: { type: String, required: true },
    testCode: { type: String },
    status: {
      type: String,
      enum: ["ordered", "received", "in_progress", "completed", "verified"],
      default: "ordered",
      index: true,
    },
    orderedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    priority: { type: String, enum: ["routine", "urgent"], default: "routine" },
  },
  { timestamps: true }
);

export const LabOrder = mongoose.model("LabOrder", labOrderSchema);
