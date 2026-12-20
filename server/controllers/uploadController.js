/**
 * Medicure AI — Cloudinary Upload Controller
 * ===========================================
 * Two endpoints:
 *
 *   POST /api/upload/avatar-signature
 *     — Authenticated. Returns a time-limited Cloudinary upload signature so
 *       the browser can POST directly to Cloudinary without exposing the API
 *       secret. The signature constrains: folder, public_id, timestamp, and
 *       the transformation applied.
 *
 *   DELETE /api/upload/avatar
 *     — Authenticated. Destroys the caller's Cloudinary asset by public_id
 *       and clears the avatar field on the MongoDB user document.
 *       The public_id is validated so a user cannot delete another user's asset.
 *
 * SECURITY DESIGN
 *   - CLOUDINARY_API_SECRET never leaves this file and is never sent to the browser.
 *   - The signature enforces folder = "medicure_ai/profiles/{uid}" so the client
 *     cannot upload to a path that belongs to a different user.
 *   - Public-id ownership is verified by checking that it starts with the
 *     authenticated user's Firebase UID before deletion.
 */

import crypto from "crypto";
import { v2 as cloudinary } from "cloudinary";
import { User } from "../models/User.js";
import { config } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { logger } from "../utils/logger.js";

function getCloudinary() {
  if (!config.cloudinary.cloudName || !config.cloudinary.apiKey || !config.cloudinary.apiSecret) {
    throw new ApiError(503,
      "Cloudinary is not configured on this server. Set CLOUDINARY_CLOUD_NAME, " +
      "CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in server/.env, then restart the backend."
    );
  }
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key:    config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure:     true,
  });
  return cloudinary;
}

// ─── POST /api/upload/avatar-signature ───────────────────────────────────────

export const getAvatarSignature = async (req, res, next) => {
  try {
    const cl  = getCloudinary();
    const uid = req.user.firebaseUid ?? String(req.user._id);

    const timestamp = Math.round(Date.now() / 1000);
    const folder    = `medicure_ai/profiles/${uid}`;
    const publicId  = `${folder}/avatar`;

    // Parameters that will be included in the signed POST to Cloudinary.
    // The signature covers all upload parameters to prevent tampering.
    const paramsToSign = {
      folder,
      public_id:         publicId,
      timestamp,
      overwrite:         true,
      invalidate:        true,
      transformation:    "c_fill,g_face,w_400,h_400,q_auto,f_auto",
    };

    const signature = cl.utils.api_sign_request(paramsToSign, config.cloudinary.apiSecret);

    res.json({
      success:   true,
      signature,
      timestamp,
      cloudName: config.cloudinary.cloudName,
      apiKey:    config.cloudinary.apiKey,  // public key — safe to expose
      folder,
      publicId,
    });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/upload/avatar ────────────────────────────────────────────────

export const deleteAvatar = async (req, res, next) => {
  try {
    const cl  = getCloudinary();
    const uid = req.user.firebaseUid ?? String(req.user._id);
    const { publicId } = req.body;

    if (!publicId || typeof publicId !== "string") {
      throw new ApiError(400, "publicId is required.");
    }

    // Ownership check: public ID must start with this user's uid folder.
    const expectedPrefix = `medicure_ai/profiles/${uid}/`;
    if (!publicId.startsWith(expectedPrefix)) {
      throw new ApiError(403, "You can only delete your own profile images.");
    }

    try {
      await cl.uploader.destroy(publicId, { invalidate: true });
    } catch (cldErr) {
      // Log but don't fail — the MongoDB cleanup below is the important part.
      logger.warn("[uploadController] Cloudinary destroy failed:", cldErr?.message ?? cldErr);
    }

    // Clear the avatar field in MongoDB.
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { avatar: "", $unset: { avatarPublicId: "" } },
      { new: true }
    );

    res.json({ success: true, user: user?.toJSON() });
  } catch (err) {
    next(err);
  }
};
