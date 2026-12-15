import { ApiError } from "../utils/ApiError.js";

/** Canonicalise a role string. Legacy aliases map to their canonical value. */
export function normalizeRole(role) {
  if (role === "lab_staff" || role === "laboratory" || role === "labStaff") return "laboratory_staff";
  return role;
}

/**
 * Require the authenticated user to have one of the allowed roles.
 * Frontend role checks are UX-only; this is the real enforcement.
 * Role comparison uses canonicalised values so legacy `lab_staff`
 * records continue to authorise exactly like `laboratory_staff`.
 */
export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized("Authentication required"));
  const userRole = normalizeRole(req.user.role);
  const allowed = roles.map(normalizeRole);
  if (!allowed.includes(userRole)) {
    return next(ApiError.forbidden(`Requires one of: ${roles.join(", ")}`));
  }
  next();
};

export const requireSuperAdmin = requireRole("super_admin");
export const requireHospitalAdmin = requireRole("hospital_admin", "super_admin");
export const requireClinicalStaff = requireRole("doctor", "nurse", "hospital_admin", "super_admin");
export const requireLabStaff = requireRole("laboratory_staff", "hospital_admin", "super_admin");
