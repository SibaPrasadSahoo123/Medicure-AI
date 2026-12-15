/**
 * /unauthorized — shown when an authenticated user tries to access a route
 * that requires a different role.
 */
import { useNavigate } from "react-router-dom";
import { ShieldOff, ArrowLeft, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth, roleDashboardPath } from "@/context/AuthContext";

export default function Unauthorized() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-destructive/10">
        <ShieldOff className="h-10 w-10 text-destructive" />
      </div>

      <h1 className="text-3xl font-bold tracking-tight text-foreground">Access Denied</h1>
      <p className="mt-3 max-w-md text-sm text-muted-foreground">
        You don't have permission to view this page. This area is restricted to a different role.
        {user && (
          <> Your current role is <strong>{user.role.replace("_", " ")}</strong>.</>
        )}
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button
          variant="default"
          className="gap-2"
          onClick={() => navigate(user ? roleDashboardPath(user.role) : "/")}
        >
          <Home className="h-4 w-4" />
          Go to my dashboard
        </Button>

        <Button
          variant="outline"
          className="gap-2"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="h-4 w-4" />
          Go back
        </Button>

        {user && (
          <Button
            variant="ghost"
            className="gap-2 text-muted-foreground"
            onClick={() => logout().then(() => navigate("/login"))}
          >
            Sign out
          </Button>
        )}
      </div>
    </div>
  );
}
