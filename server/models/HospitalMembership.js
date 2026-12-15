import mongoose from "mongoose";

const hospitalMembershipSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
    role: {
      type: String,
      enum: ["hospital_admin", "doctor", "nurse", "laboratory_staff", "lab_staff", "pharmacist"],
      required: true,
    },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department" },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// A user can hold a given role within a hospital only once.
hospitalMembershipSchema.index({ userId: 1, hospitalId: 1, role: 1 }, { unique: true });

export const HospitalMembership = mongoose.model("HospitalMembership", hospitalMembershipSchema);
