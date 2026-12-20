import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
      match: [/^\S+@\S+\.\S+$/, "Invalid email"],
    },
    password: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: [
        "super_admin",
        "hospital_admin",
        "doctor",
        "nurse",
        "patient",
        "laboratory_staff", // canonical
        "lab_staff",       // legacy value — migrated by scripts/migrate-roles.js
        "pharmacist",
        "caregiver",
      ],
      required: true,
      index: true,
    },
    phone: { type: String, trim: true },
    // Profile picture — stored as a Cloudinary HTTPS URL.
    avatar:         { type: String, default: "" },
    // Cloudinary public_id — used by the server to destroy the asset on removal.
    avatarPublicId: { type: String, default: "" },
    // Null for super_admin, patient and caregiver (patients aren't tied to a hospital)
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", index: true },
    isApproved: { type: Boolean, default: true }, // false until hospital approved for staff
    status: { type: String, enum: ["active", "inactive", "pending", "deleted"], default: "active", index: true },
    lastLoginAt: { type: Date },
    // Firebase UID — set when a user signs in via Firebase Auth.
    firebaseUid: { type: String, sparse: true, index: true },
  },
  { timestamps: true }
);

// Never return the password hash in any JSON response.
userSchema.methods.toJSON = function toJSON() {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

export const User = mongoose.model("User", userSchema);
