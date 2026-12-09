import jwt from "jsonwebtoken";
import { config } from "../config/env.js";
import { ApiError } from "./ApiError.js";

export function signAccessToken(payload) {
  return jwt.sign(payload, config.jwt.accessSecret, {
    expiresIn: config.jwt.accessExpiresIn,
  });
}

export function signRefreshToken(payload) {
  return jwt.sign(payload, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshExpiresIn,
  });
}

export function verifyAccessToken(token) {
  try {
    return jwt.verify(token, config.jwt.accessSecret);
  } catch {
    throw ApiError.unauthorized("Invalid or expired access token");
  }
}

export function verifyRefreshToken(token) {
  try {
    return jwt.verify(token, config.jwt.refreshSecret);
  } catch {
    throw ApiError.unauthorized("Invalid or expired refresh token");
  }
}

/**
 * Build the JWT payload stored in the token. Keeps the token small.
 */
export function tokenPayloadFor(user) {
  return {
    sub: String(user._id),
    role: user.role,
    hospitalId: user.hospitalId ? String(user.hospitalId) : null,
  };
}
