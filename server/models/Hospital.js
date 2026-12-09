import mongoose from "mongoose";

const hospitalSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    registrationNumber: { type: String, required: true, unique: true, trim: true },
    address: {
      line1: { type: String },
      city: { type: String },
      state: { type: String },
      country: { type: String },
      pincode: { type: String },
    },
    contact: {
      phone: { type: String },
      email: { type: String, lowercase: true },
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "suspended"],
      default: "pending",
      index: true,
    },
    superAdminId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    hospitalAdminId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    logo: { type: String },
  },
  { timestamps: true }
);

hospitalSchema.index({ name: 1, city: 1 });

export const Hospital = mongoose.model("Hospital", hospitalSchema);
