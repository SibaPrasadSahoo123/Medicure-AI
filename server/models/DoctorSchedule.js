import mongoose from "mongoose";

const doctorScheduleSchema = new mongoose.Schema(
  {
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true, index: true },
    dayOfWeek: { type: Number, min: 0, max: 6, required: true },
    startTime: { type: String, required: true }, // "HH:mm"
    endTime: { type: String, required: true },
    slotDurationMin: { type: Number, default: 30, min: 5 },
    isAvailable: { type: Boolean, default: true },
  },
  { timestamps: true }
);

doctorScheduleSchema.index({ doctorId: 1, dayOfWeek: 1 });

export const DoctorSchedule = mongoose.model("DoctorSchedule", doctorScheduleSchema);
