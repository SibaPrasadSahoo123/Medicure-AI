/**
 * Central role management utility.
 *
 * Single source of truth for canonical role identifiers, dashboard routes,
 * role normalisation (legacy aliases) and role-access validation.
 * Every login form, registration form, AuthContext, protected route and
 * dashboard redirect must use these helpers — never its own inline mapping.
 */

export type CanonicalRole =
  | "super_admin"
  | "hospital_admin"
  | "doctor"
  | "nurse"
  | "patient"
  | "laboratory_staff"
  | "pharmacist"
  | "caregiver";

/** Public-facing canonical dashboard routes (redirect targets). */
export const ROLE_ROUTES: Record<CanonicalRole, string> = {
  super_admin:       "/super-admin/dashboard",
  hospital_admin:    "/hospital-admin/dashboard",
  doctor:            "/doctor/dashboard",
  nurse:             "/nurse/dashboard",
  patient:           "/patient/dashboard",
  laboratory_staff:  "/laboratory/dashboard",
  pharmacist:        "/pharmacist/dashboard",
  caregiver:         "/caregiver/dashboard",
};

/** Authenticated app-shell routes that actually render each dashboard. */
export const APP_DASHBOARD_ROUTES: Record<CanonicalRole, string> = {
  super_admin:       "/app/super-admin/dashboard",
  hospital_admin:    "/app/hospital-admin/dashboard",
  doctor:            "/app/doctor/dashboard",
  nurse:             "/app/nurse/dashboard",
  patient:           "/app/patient/dashboard",
  laboratory_staff:  "/app/laboratory/dashboard",
  pharmacist:        "/app/pharmacy/dashboard",
  caregiver:        "/app/caregiver/dashboard",
};

const LEGACY_ALIASES: Record<string, CanonicalRole> = {
  lab_staff:     "laboratory_staff",
  laboratory:    "laboratory_staff",
  labStaff:      "laboratory_staff",
  lab:           "laboratory_staff",
};

/**
 * Normalise any incoming role string to its canonical identifier.
 * Returns null for unknown/unsupported roles — callers must NOT fall back
 * to "patient"; they should route to /unauthorized or /no-account instead.
 */
export function normalizeRole(role: unknown): CanonicalRole | null {
  if (typeof role !== "string") return null;
  const direct = role as CanonicalRole;
  if (direct in ROLE_ROUTES) return direct;
  return LEGACY_ALIASES[role] ?? null;
}

/** Dashboard route inside the authenticated app shell. Never defaults to patient. */
export function getDashboardRoute(role: unknown): string | null {
  const canonical = normalizeRole(role);
  return canonical ? APP_DASHBOARD_ROUTES[canonical] : null;
}

/** Public-facing dashboard URL (top-level alias path). */
export function getPublicDashboardRoute(role: unknown): string | null {
  const canonical = normalizeRole(role);
  return canonical ? ROLE_ROUTES[canonical] : null;
}

export interface RoleBearer {
  role: unknown;
  status?: unknown;
}

/**
 * Validate that a verified user profile is allowed to act as `requiredRole`.
 * Returns an explanatory result — never silently downgrades or reassigns roles.
 */
export function validateRoleAccess(
  user: RoleBearer | null | undefined,
  requiredRole: string
): { ok: boolean; reason?: "unauthenticated" | "unknown_role" | "role_mismatch" } {
  if (!user) return { ok: false, reason: "unauthenticated" };
  const userRole    = normalizeRole(user.role);
  const required    = normalizeRole(requiredRole);
  if (!userRole)    return { ok: false, reason: "unknown_role" };
  if (required !== userRole) return { ok: false, reason: "role_mismatch" };
  return { ok: true };
}

export const ALL_CANONICAL_ROLES: CanonicalRole[] = Object.keys(ROLE_ROUTES) as CanonicalRole[];
