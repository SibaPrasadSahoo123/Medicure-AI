/**
 * Medicure AI — Avatar service (Cloudinary)
 * ==========================================
 * Replaces the previous Firebase Storage implementation.
 *
 * UPLOAD FLOW
 *   1. POST /api/upload/avatar-signature   — backend returns a time-limited
 *      Cloudinary signature (API secret never leaves the server).
 *   2. POST api.cloudinary.com/…/image/upload — browser POSTs directly to
 *      Cloudinary with XHR so we get real upload-progress events.
 *   3. PUT /auth/me { avatar, avatarPublicId } — backend stores the URL and
 *      public_id in MongoDB so they survive logout / page refresh.
 *
 * DELETE FLOW
 *   1. DELETE /api/upload/avatar { publicId } — backend verifies ownership
 *      (public_id must start with the caller's uid folder), calls Cloudinary
 *      destroy, then clears the MongoDB field.
 *
 * SECURITY
 *   - CLOUDINARY_API_SECRET is NEVER referenced here.
 *   - Only the cloud name and public API key travel to the browser.
 *   - Public_id includes the Firebase UID in the path, enforced server-side.
 */
import { auth } from "@/lib/firebase";
import { post, api as axiosApi } from "@/services/api";
import type { User } from "@/types";

export interface UploadProgress {
  percent: number;
  state: "running" | "paused" | "error" | "success";
}

export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;   // 5 MB
export const AVATAR_ACCEPT    = ["image/jpeg", "image/png", "image/webp"];

/** Returns a validation error message, or null when the file is acceptable. */
export function validateAvatarFile(file: File): string | null {
  if (!AVATAR_ACCEPT.includes(file.type)) {
    return "Only JPG, PNG and WebP images are allowed.";
  }
  if (file.size > AVATAR_MAX_BYTES) {
    return `Image is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum is 5 MB.`;
  }
  return null;
}

interface SignaturePayload {
  success: boolean;
  signature: string;
  timestamp: number;
  cloudName: string;
  apiKey: string;
  folder: string;
  publicId: string;
}

interface CloudinaryUploadResponse {
  secure_url: string;
  public_id: string;
  format: string;
  bytes: number;
  width: number;
  height: number;
}

/**
 * Upload an avatar to Cloudinary via signed upload.
 *
 * Uses XHR (not fetch) so we get real upload-progress events.
 * The returned User is updated in AuthContext by the calling component.
 */
export function uploadAvatar(
  file: File,
  onProgress?: (p: UploadProgress) => void
): Promise<User> {
  return new Promise(async (resolve, reject) => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      reject(new Error("Not authenticated. Please log in and try again."));
      return;
    }

    // ── 1. Get a time-limited signed upload payload from our backend ──────
    let sigPayload: SignaturePayload;
    try {
      sigPayload = await post<SignaturePayload>("/upload/avatar-signature");
    } catch (e) {
      reject(new Error(
        "Could not obtain upload credentials. " +
        "Please ensure CLOUDINARY_* variables are set in server/.env and restart the backend."
      ));
      return;
    }

    const { signature, timestamp, cloudName, apiKey, folder, publicId } = sigPayload;

    // ── 2. POST directly to Cloudinary with XHR for progress events ───────
    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", folder);
    formData.append("public_id", publicId);
    formData.append("signature", signature);
    formData.append("timestamp", String(timestamp));
    formData.append("api_key", apiKey);
    formData.append("overwrite", "true");
    formData.append("invalidate", "true");
    formData.append("transformation", "c_fill,g_face,w_400,h_400,q_auto,f_auto");

    const uploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;
    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable) {
        const percent = Math.round((e.loaded / e.total) * 100);
        onProgress?.({ percent, state: "running" });
      }
    });

    xhr.addEventListener("load", async () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        onProgress?.({ percent: 0, state: "error" });
        let msg = `Cloudinary upload failed (HTTP ${xhr.status}).`;
        try {
          const body = JSON.parse(xhr.responseText);
          if (body?.error?.message) msg = body.error.message;
        } catch { /* noop */ }
        reject(new Error(msg));
        return;
      }

      onProgress?.({ percent: 100, state: "success" });

      let cldResponse: CloudinaryUploadResponse;
      try {
        cldResponse = JSON.parse(xhr.responseText);
      } catch {
        reject(new Error("Invalid JSON response from Cloudinary."));
        return;
      }

      // ── 3. Persist URL and public_id to MongoDB via Express ────────────
      try {
        const res = await axiosApi.put<{ success: boolean; user: User }>("/auth/me", {
          avatar:        cldResponse.secure_url,
          avatarPublicId: cldResponse.public_id,
        });
        resolve(res.data.user);
      } catch (e) {
        reject(new Error("Upload to Cloudinary succeeded but saving to your profile failed. Please retry."));
      }
    });

    xhr.addEventListener("error", () => {
      onProgress?.({ percent: 0, state: "error" });
      reject(new Error("Network error during upload. Please check your internet connection and retry."));
    });

    xhr.addEventListener("abort", () => {
      onProgress?.({ percent: 0, state: "error" });
      reject(new Error("Upload was cancelled."));
    });

    xhr.open("POST", uploadUrl);
    xhr.send(formData);
  });
}

/**
 * Remove the authenticated user's avatar.
 * The backend verifies ownership before calling Cloudinary destroy.
 */
export async function removeAvatar(currentPublicId?: string): Promise<User> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Not authenticated.");

  if (currentPublicId) {
    // Best-effort server-side delete — don't fail if already gone.
    try {
      await axiosApi.delete<{ success: boolean; user: User }>("/upload/avatar", {
        data: { publicId: currentPublicId },
      });
    } catch {
      // Fall through — still clear the MongoDB field below.
    }
  }

  // Even if the Cloudinary delete above failed, clear the URL in MongoDB.
  const res = await axiosApi.put<{ success: boolean; user: User }>("/auth/me", {
    avatar: "",
    avatarPublicId: "",
  });
  return res.data.user;
}
