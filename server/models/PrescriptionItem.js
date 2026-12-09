import mongoose from "mongoose";

const prescriptionItemSchema = new mongoose.Schema(
  {
    prescriptionId: { type: mongoose.Schema.Types.ObjectId, ref: "Prescription", required: true, index: true },
    medicineName: { type: String, required: true },
    dosage: { type: String },
    frequency: { type: String },
    duration: { type: String },
    quantity: { type: Number, min: 0 },
    instructions: { type: String },
    isDispensed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const PrescriptionItem = mongoose.model("PrescriptionItem", prescriptionItemSchema);
