import { User } from "../models/User.js";
import { verifyAccessToken } from "../utils/jwt.js";
import { verifyFirebaseToken } from "./firebaseAuth.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/**
 * Protect routes — accept either:
 *   - `Authorization: Bearer <JWT>`   (legacy / demo accounts)
 *   - `Authorization: Firebase <ID_TOKEN>`  (Firebase-authenticated users)
 *
 * In both cases the full user document is loaded from MongoDB and placed on
 * req.user. Backend authorization must NEVER rely on client-supplied roles.
 */
export const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || "";

  if (!header.startsWith("Bearer ") && !header.startsWith("Firebase ")) {
    throw ApiError.unauthorized("Authentication required");
  }

  if (header.startsWith("Firebase ")) {
    // ── Firebase ID token path ─────────────────────────────────────────
    const idToken = header.slice(9).trim();
    let decoded;
    try {
      decoded = await verifyFirebaseToken(idToken);
    } catch {
      throw ApiError.unauthorized("Invalid or expired Firebase token");
    }

    // Look up the user by their Firebase UID (stored in the `firebaseUid` field).
    const user = await User.findOne({ firebaseUid: decoded.uid });
    if (!user) {
      throw ApiError.unauthorized(
        "Firebase user not linked to a Medicure account. Please sign in via the app to complete setup."
      );
    }
    if (user.status !== "active") throw ApiError.forbidden("Account is not active");

    req.user = user;
    return next();
  }

  // ── Legacy JWT path ─────────────────────────────────────────────────
  const token = header.slice(7).trim();
  const decoded = verifyAccessToken(token);

  const user = await User.findById(decoded.sub);
  if (!user) throw ApiError.unauthorized("User no longer exists");
  if (user.status !== "active") throw ApiError.forbidden("Account is not active");

  req.user = user;
  next();
});

/**
 * Optional auth: attach req.user if a valid token is present, otherwise continue.
 */
export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || "";

  if (header.startsWith("Firebase ")) {
    try {
      const decoded = await verifyFirebaseToken(header.slice(9).trim());
      const user = await User.findOne({ firebaseUid: decoded.uid });
      if (user) req.user = user;
    } catch {
      // ignore — treated as anonymous
    }
    return next();
  }

  if (header.startsWith("Bearer ")) {
    try {
      const decoded = verifyAccessToken(header.slice(7).trim());
      const user = await User.findById(decoded.sub);
      if (user) req.user = user;
    } catch {
      // ignore — treated as anonymous
    }
  }
  next();
});
