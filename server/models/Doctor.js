import mongoose from "mongoose";

const doctorSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department" },
    specialization: { type: String, trim: true },
    qualifications: { type: String },
    experienceYears: { type: Number, min: 0 },
    consultationFee: { type: Number, min: 0 },
    bio: { type: String },
    consultMode: { type: String, enum: ["in-person", "video", "both"], default: "in-person" },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
  },
  { timestamps: true }
);

export const Doctor = mongoose.model("Doctor", doctorSchema);
