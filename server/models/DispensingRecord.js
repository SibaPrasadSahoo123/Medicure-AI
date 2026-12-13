import mongoose from "mongoose";

/**
 * Records every dispensing action with full audit trail.
 * Statuses follow the full dispensing lifecycle.
 */
const dispensingRecordSchema = new mongoose.Schema(
  {
    prescriptionId: { type: mongoose.Schema.Types.ObjectId, ref: "Prescription", required: true, index: true },
    patientId:      { type: mongoose.Schema.Types.ObjectId, ref: "User",         required: true, index: true },
    hospitalId:     { type: mongoose.Schema.Types.ObjectId, ref: "Hospital",     required: true, index: true },
    invoiceId:      { type: mongoose.Schema.Types.ObjectId, ref: "Invoice" },
    pharmacistId:   { type: mongoose.Schema.Types.ObjectId, ref: "User",         required: true },

    status: {
      type: String,
      enum: ["pending", "processing", "partially_dispensed", "dispensed", "cancelled"],
      default: "pending",
      index: true,
    },

    items: [
      {
        prescriptionItemId: { type: mongoose.Schema.Types.ObjectId, ref: "PrescriptionItem" },
        medicineId:         { type: mongoose.Schema.Types.ObjectId, ref: "Medicine" },
        medicineName:       { type: String, required: true },
        quantityRequested:  { type: Number, required: true, min: 1 },
        quantityDispensed:  { type: Number, default: 0, min: 0 },
        unitPrice:          { type: Number, default: 0, min: 0 },
        isDispensed:        { type: Boolean, default: false },
      },
    ],

    totalAmount:  { type: Number, default: 0, min: 0 },
    notes:        { type: String },
    cancelReason: { type: String },
  },
  { timestamps: true }
);

export const DispensingRecord = mongoose.model("DispensingRecord", dispensingRecordSchema);
