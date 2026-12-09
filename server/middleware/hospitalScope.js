import { ApiError } from "../utils/ApiError.js";

/**
 * Build a Mongoose filter object scoped to the caller's hospital, enforcing
 * tenant isolation. Super admins can either pass an explicit hospitalId or
 * see across hospitals. Staff can only see their own hospital.
 */
export function hospitalScopeFilter(req, baseField = "hospitalId") {
  if (!req.user) return { [baseField]: null };

  if (req.user.role === "super_admin") {
    // Super admin may scope to a specific hospital if requested, else unrestricted.
    if (req.query.hospitalId) return { [baseField]: req.query.hospitalId };
    return {};
  }

  if (!req.user.hospitalId) {
    // Staff without a hospital assignment cannot access hospital-scoped data.
    throw ApiError.forbidden("You are not assigned to a hospital");
  }
  return { [baseField]: req.user.hospitalId };
}

/**
 * Ensure the user belongs to the hospital referenced in the body/params.
 */
export function assertOwnHospital(req, hospitalId) {
  if (!req.user) throw ApiError.unauthorized();
  if (req.user.role === "super_admin") return;
  if (String(req.user.hospitalId) !== String(hospitalId)) {
    throw ApiError.forbidden("Not allowed to access this hospital's data");
  }
}
