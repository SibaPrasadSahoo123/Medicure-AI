import { Navigate, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import type { Role } from "@/types";
import { useAuth, roleDashboardPath } from "@/context/AuthContext";
import { normalizeRole, validateRoleAccess } from "@/lib/roles";

/** Full-screen spinner used while auth state is loading. */
function AuthSpinner() {
  return (
    <div className="flex h-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
        <p className="text-sm text-muted-foreground">Loading…</p>
      </div>
    </div>
  );
}

/**
 * Auth-only guard: any authenticated (and active) user may pass.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading, authStatus } = useAuth();
  const location = useLocation();

  if (loading || authStatus === "loading") return <AuthSpinner />;

  if (authStatus === "no_account")       return <Navigate to="/no-account"       replace />;
  if (authStatus === "pending_approval") return <Navigate to="/pending-approval" replace />;
  if (!isAuthenticated)                  return <Navigate to="/login" state={{ from: location }} replace />;

  return <>{children}</>;
}

/**
 * Redirect an authenticated user to their role-specific dashboard root.
 */
export function RoleRedirect() {
  const { user, loading, authStatus } = useAuth();

  if (loading || authStatus === "loading") return <AuthSpinner />;

  if (authStatus === "no_account")       return <Navigate to="/no-account"       replace />;
  if (authStatus === "pending_approval") return <Navigate to="/pending-approval" replace />;
  if (!user)                             return <Navigate to="/login"             replace />;

  // Unknown roles never fall back to a dashboard — they go to /unauthorized.
  const route = normalizeRole(user.role) ? roleDashboardPath(user.role) : null;
  if (!route) return <Navigate to="/unauthorized" replace />;
  return <Navigate to={route} replace />;
}

interface RequireRoleProps {
  roles: Role[];
  children: ReactNode;
}

/**
 * Route guard — requires both authentication AND the correct role.
 *
 * - Loading          → spinner
 * - No account       → /no-account
 * - Pending approval → /pending-approval
 * - Unauthenticated  → /login  (preserves `from` state)
 * - Wrong role       → /unauthorized
 * - Correct role     → renders children
 *
 * Frontend role checks are for UX only. The backend enforces authorization
 * on every API request independently.
 */
export function RequireRole({ roles, children }: RequireRoleProps) {
  const { user, loading, authStatus } = useAuth();
  const location = useLocation();

  if (loading || authStatus === "loading") return <AuthSpinner />;

  if (authStatus === "no_account")       return <Navigate to="/no-account"       replace />;
  if (authStatus === "pending_approval") return <Navigate to="/pending-approval" replace />;

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Central validation — role comparisons run through canonicalised values.
  const allowed = roles.some((r) => validateRoleAccess(user, r).ok);
  if (!allowed) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children}</>;
}
