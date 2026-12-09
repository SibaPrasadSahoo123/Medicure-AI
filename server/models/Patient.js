import mongoose from "mongoose";

const patientSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ["male", "female", "other"] },
    bloodGroup: { type: String },
    address: {
      line1: { type: String },
      city: { type: String },
      state: { type: String },
      pincode: { type: String },
    },
    emergencyContact: {
      name: { type: String },
      phone: { type: String },
      relation: { type: String },
    },
    heightCm: { type: Number, min: 0 },
    weightKg: { type: Number, min: 0 },
    allergies: [{ type: String }],
    chronicConditions: [{ type: String }],
  },
  { timestamps: true }
);

export const Patient = mongoose.model("Patient", patientSchema);
