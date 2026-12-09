import mongoose from "mongoose";

const departmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
    headDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    description: { type: String },
  },
  { timestamps: true }
);

departmentSchema.index({ hospitalId: 1, name: 1 }, { unique: true });

export const Department = mongoose.model("Department", departmentSchema);
