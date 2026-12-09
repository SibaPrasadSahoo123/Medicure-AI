import mongoose from "mongoose";

const invoiceSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
    type: { type: String, enum: ["pharmacy", "lab", "consultation", "other"], required: true },
    status: { type: String, enum: ["unpaid", "paid", "cancelled"], default: "unpaid", index: true },
    totalAmount: { type: Number, default: 0, min: 0 },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const Invoice = mongoose.model("Invoice", invoiceSchema);
