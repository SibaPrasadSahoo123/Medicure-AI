import mongoose from "mongoose";

const invoiceItemSchema = new mongoose.Schema(
  {
    invoiceId:   { type: mongoose.Schema.Types.ObjectId, ref: "Invoice",  required: true, index: true },
    description: { type: String, required: true },
    medicineId:  { type: mongoose.Schema.Types.ObjectId, ref: "Medicine" }, // linked medicine if pharmacy
    quantity:    { type: Number, default: 1, min: 1 },
    unitPrice:   { type: Number, default: 0, min: 0 },
    gstPercent:  { type: Number, default: 0, min: 0 },
    gstAmount:   { type: Number, default: 0, min: 0 },
    amount:      { type: Number, default: 0, min: 0 }, // subtotal before GST
    totalAmount: { type: Number, default: 0, min: 0 }, // amount + gstAmount
    refId:       { type: String }, // polymorphic: prescription/lab order id
  },
  { timestamps: true }
);

export const InvoiceItem = mongoose.model("InvoiceItem", invoiceItemSchema);
