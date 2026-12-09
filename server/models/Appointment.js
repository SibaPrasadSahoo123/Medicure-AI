import mongoose from "mongoose";

const appointmentSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department" },
    slot: {
      date: { type: Date, required: true },
      startTime: { type: String, required: true },
      endTime: { type: String, required: true },
    },
    reason: { type: String },
    concernText: { type: String },
    concernAudioPath: { type: String },
    status: {
      type: String,
      enum: ["pending", "confirmed", "in_consultation", "completed", "cancelled", "no_show"],
      default: "pending",
      index: true,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

appointmentSchema.index({ hospitalId: 1, status: 1, "slot.date": 1 });

export const Appointment = mongoose.model("Appointment", appointmentSchema);
