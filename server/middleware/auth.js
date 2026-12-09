import { User } from "../models/User.js";
import { verifyAccessToken } from "../utils/jwt.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/**
 * Protect routes: require a valid access token. Loads the full user onto
 * req.user (without password). Server-side authorization must NOT rely on
 * any client-supplied role value.
 */
export const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    throw ApiError.unauthorized("Authentication required");
  }
  const token = header.slice(7).trim();
  const decoded = verifyAccessToken(token);

  const user = await User.findById(decoded.sub);
  if (!user) throw ApiError.unauthorized("User no longer exists");
  if (user.status !== "active") throw ApiError.forbidden("Account is not active");

  req.user = user;
  next();
});

/**
 * Optional auth: attach req.user if a token is present, otherwise continue.
 */
export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || "";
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
