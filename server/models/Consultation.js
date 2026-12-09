import mongoose from "mongoose";

const consultationSchema = new mongoose.Schema(
  {
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", required: true, unique: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
    notes: { type: String },
    diagnosis: { type: String },
    followUpPlan: { type: String },
    aiSummaryRef: { type: mongoose.Schema.Types.ObjectId, ref: "MedicalRecord" },
    status: { type: String, enum: ["draft", "completed"], default: "draft" },
    startedAt: { type: Date },
    endedAt: { type: Date },
  },
  { timestamps: true }
);

export const Consultation = mongoose.model("Consultation", consultationSchema);
