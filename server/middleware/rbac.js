import { ApiError } from "../utils/ApiError.js";

/**
 * Require the authenticated user to have one of the allowed roles.
 * Frontend role checks are UX-only; this is the real enforcement.
 */
export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized("Authentication required"));
  if (!roles.includes(req.user.role)) {
    return next(ApiError.forbidden(`Requires one of: ${roles.join(", ")}`));
  }
  next();
};

export const requireSuperAdmin = requireRole("super_admin");
export const requireHospitalAdmin = requireRole("hospital_admin", "super_admin");
export const requireClinicalStaff = requireRole("doctor", "nurse", "hospital_admin", "super_admin");
