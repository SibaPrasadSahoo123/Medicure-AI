import mongoose from "mongoose";

/**
 * MedicationSchedule — a medicine + dosing schedule attached to a patient.
 * Created by doctors or caregivers (if authorised via consent).
 * Caregivers can mark individual slots as given/missed.
 */
const scheduleItemSchema = new mongoose.Schema(
  {
    time: { type: String, required: true }, // "08:00"
    status: { type: String, enum: ["pending", "given", "missed", "skipped"], default: "pending" },
    takenAt: { type: Date },
    note: { type: String },
  },
  { _id: false }
);

const medicationScheduleSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    caregiverId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true }, // set when caregiver creates it
    prescriptionItemId: { type: mongoose.Schema.Types.ObjectId, ref: "PrescriptionItem" }, // optional link to prescription
    medicineName: { type: String, required: true, trim: true },
    dosage: { type: String },           // e.g. "1 tablet"
    frequency: { type: String },        // e.g. "twice daily"
    instructions: { type: String },     // e.g. "take with food"
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    // Per-day slots for the current day — reset/repopulated by a cron or on-demand
    todaySlots: { type: [scheduleItemSchema], default: [] },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

medicationScheduleSchema.index({ patientId: 1, isActive: 1 });

export const MedicationSchedule = mongoose.model("MedicationSchedule", medicationScheduleSchema);
