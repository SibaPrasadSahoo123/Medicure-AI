import mongoose from "mongoose";

const invoiceItemSchema = new mongoose.Schema(
  {
    invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: "Invoice", required: true, index: true },
    description: { type: String, required: true },
    quantity: { type: Number, default: 1, min: 1 },
    unitPrice: { type: Number, default: 0, min: 0 },
    amount: { type: Number, default: 0, min: 0 },
    refId: { type: String }, // polymorphic: prescription/lab order id
  },
  { timestamps: true }
);

export const InvoiceItem = mongoose.model("InvoiceItem", invoiceItemSchema);
