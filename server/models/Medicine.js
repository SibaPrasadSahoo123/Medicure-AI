import mongoose from "mongoose";

const medicineSchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
    name: { type: String, required: true, trim: true },
    genericName: { type: String },
    category: { type: String },
    unit: { type: String },
    stockQty: { type: Number, default: 0, min: 0 },
    price: { type: Number, default: 0, min: 0 },
    manufacturer: { type: String },
  },
  { timestamps: true }
);

medicineSchema.index({ hospitalId: 1, name: 1 });

export const Medicine = mongoose.model("Medicine", medicineSchema);
