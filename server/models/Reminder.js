import mongoose from "mongoose";

/**
 * Reminder — a caregiver-set reminder for medication or care tasks.
 * Task 8.5: Reminders + permission expiry display + auto-stop on revoke/expire.
 */
const reminderSchema = new mongoose.Schema(
  {
    caregiverId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    consentId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientConsent", required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    type: {
      type: String,
      enum: ["medication", "appointment", "vitals_check", "other"],
      default: "medication",
    },
    scheduledAt: { type: Date, required: true },   // next occurrence
    repeatPattern: {
      type: String,
      enum: ["none", "daily", "weekly"],
      default: "none",
    },
    status: {
      type: String,
      enum: ["active", "done", "dismissed", "auto_stopped"],
      default: "active",
      index: true,
    },
    // Auto-stopped when linked consent is revoked/expired
    autoStoppedReason: { type: String },
  },
  { timestamps: true }
);

reminderSchema.index({ caregiverId: 1, status: 1, scheduledAt: 1 });

export const Reminder = mongoose.model("Reminder", reminderSchema);
