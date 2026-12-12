import mongoose from "mongoose";

const medicineSchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },

    // Identity
    name:        { type: String, required: true, trim: true },
    brandName:   { type: String, trim: true },
    genericName: { type: String, trim: true },
    category:    { type: String, trim: true },          // e.g. "Antibiotic", "Analgesic"
    manufacturer: { type: String, trim: true },
    unit:        { type: String, trim: true, default: "tablet" }, // tablet, ml, mg, etc.

    // Stock
    stockQty:    { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 10, min: 0 },
    batchNumber: { type: String, trim: true },
    expiryDate:  { type: Date },

    // Pricing
    price:       { type: Number, default: 0, min: 0 },  // per unit
    gstPercent:  { type: Number, default: 0, min: 0, max: 100 }, // GST rate

    // Prescription control
    requiresPrescription: { type: Boolean, default: false },

    // Status
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

medicineSchema.index({ hospitalId: 1, name: 1 });
medicineSchema.index({ hospitalId: 1, batchNumber: 1 });

export const Medicine = mongoose.model("Medicine", medicineSchema);
