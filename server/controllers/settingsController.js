import { UserSettings } from "../models/UserSettings.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

const DEFAULTS = {
  notifications: { email: true, push: false, accessAlerts: true },
  appearance:    { theme: "light" },
  preferences:   { aiLanguage: "en", dateFormat: "dmy" },
};

/** GET /api/settings — current user's settings (created on first read). */
export const getSettings = asyncHandler(async (req, res) => {
  let doc = await UserSettings.findOne({ userId: req.user._id });
  if (!doc) doc = await UserSettings.create({ userId: req.user._id, ...structuredClone(DEFAULTS) });
  res.json({ success: true, settings: doc.toJSON() });
});

/** PUT /api/settings — full replace of the settings document. */
export const putSettings = asyncHandler(async (req, res) => {
  const { notifications, appearance, preferences } = req.body ?? {};
  const doc = await UserSettings.findOneAndUpdate(
    { userId: req.user._id },
    {
      userId: req.user._id,
      notifications: { ...DEFAULTS.notifications, ...(notifications ?? {}) },
      appearance:    { ...DEFAULTS.appearance, ...(appearance ?? {}) },
      preferences:   { ...DEFAULTS.preferences, ...(preferences ?? {}) },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  res.json({ success: true, settings: doc });
});

/** PATCH /api/settings — merge only the provided nested fields. */
export const patchSettings = asyncHandler(async (req, res) => {
  const { notifications, appearance, preferences } = req.body ?? {};
  if (!notifications && !appearance && !preferences) {
    throw ApiError.badRequest("Provide at least one of: notifications, appearance, preferences");
  }
  const set = {};
  if (notifications) for (const [k, v] of Object.entries(notifications)) set[`notifications.${k}`] = v;
  if (appearance)    for (const [k, v] of Object.entries(appearance))    set[`appearance.${k}`]    = v;
  if (preferences)   for (const [k, v] of Object.entries(preferences))   set[`preferences.${k}`]   = v;

  const doc = await UserSettings.findOneAndUpdate(
    { userId: req.user._id },
    { $set: set },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  res.json({ success: true, settings: doc });
});
