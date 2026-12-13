import mongoose from "mongoose";

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, unique: true, index: true }, // auto-generated
    patientId:     { type: mongoose.Schema.Types.ObjectId, ref: "User",     required: true, index: true },
    hospitalId:    { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
    prescriptionId:{ type: mongoose.Schema.Types.ObjectId, ref: "Prescription" },

    type: {
      type: String,
      enum: ["pharmacy", "lab", "consultation", "other"],
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
      index: true,
    },

    // Amounts
    subtotal:    { type: Number, default: 0, min: 0 },
    gstAmount:   { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, default: 0, min: 0 },

    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    paidAt:      { type: Date },
    notes:       { type: String },
  },
  { timestamps: true }
);

// Auto-generate invoice number before first save
invoiceSchema.pre("save", async function (next) {
  if (!this.invoiceNumber) {
    const count = await this.constructor.countDocuments();
    const year  = new Date().getFullYear();
    this.invoiceNumber = `INV-${year}-${String(count + 1).padStart(6, "0")}`;
  }
  next();
});

export const Invoice = mongoose.model("Invoice", invoiceSchema);
