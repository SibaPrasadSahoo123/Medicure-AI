import mongoose from "mongoose";

/**
 * Per-user application settings. One document per user (userId is unique),
 * so toggles persist and can never duplicate.
 */
const userSettingsSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    notifications: {
      email:        { type: Boolean, default: true },
      push:         { type: Boolean, default: false },
      accessAlerts: { type: Boolean, default: true },
    },
    appearance: {
      theme: { type: String, enum: ["light", "dark", "system"], default: "light" },
    },
    preferences: {
      aiLanguage: { type: String, enum: ["en", "hi", "or", "te"], default: "en" },
      dateFormat: { type: String, enum: ["dmy", "mdy", "ymd"], default: "dmy" },
    },
  },
  { timestamps: true }
);

export const UserSettings = mongoose.model("UserSettings", userSettingsSchema);
