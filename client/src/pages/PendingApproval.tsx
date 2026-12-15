/**
 * /pending-approval
 *
 * Shown when an authenticated user has a Medicure AI account but their
 * `status` is "pending" or "inactive" — meaning a Hospital Admin has not
 * yet approved their account.
 *
 * Also shown via RequireRole when user.status !== "active".
 */
import { Clock, LogOut, Mail, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { ROLE_LABELS } from "@/data/demo";

export default function PendingApproval() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const handleRefresh = async () => {
    // Re-trigger session sync by signing out and back in.
    // The simplest UX is to reload the page — onAuthStateChanged will re-run.
    toast.info("Checking approval status…");
    window.location.reload();
  };

  const roleLabel = user?.role ? (ROLE_LABELS[user.role] ?? user.role) : "Staff";

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <div className="w-full max-w-md">
        <Card className="p-8 text-center shadow-sm">
          {/* Icon */}
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100">
            <Clock className="h-8 w-8 text-amber-600" />
          </div>

          <h1 className="text-2xl font-bold tracking-tight">Account Pending Approval</h1>

          <p className="mt-3 text-sm text-muted-foreground">
            Your <strong>{roleLabel}</strong> account has been created successfully
            {user?.email && (
              <> for <strong>{user.email}</strong></>
            )}.
          </p>

          <p className="mt-2 text-sm text-muted-foreground">
            Your Hospital Admin needs to approve your account before you can access
            your dashboard. This usually takes a short time.
          </p>

          <div className="mt-6 rounded-xl border border-border bg-muted/20 p-4 text-left text-sm">
            <p className="font-semibold text-foreground">What to do:</p>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-muted-foreground">
              <li>Contact your Hospital Admin and ask them to approve your account.</li>
              <li>Once approved, click <strong>"Check again"</strong> below or log out and log back in.</li>
              <li>You will be redirected to your dashboard automatically after approval.</li>
            </ol>
          </div>

          {user?.role && (
            <div className="mt-4 rounded-xl border border-border bg-muted/10 px-4 py-3 text-xs text-muted-foreground">
              <strong>Your role:</strong>{" "}
              <span className="font-medium text-foreground capitalize">{roleLabel}</span>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2.5">
            <Button className="w-full gap-2" onClick={handleRefresh}>
              <RefreshCw className="h-4 w-4" />
              Check again
            </Button>

            <Button variant="outline" className="w-full gap-2" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </div>

          <p className="mt-5 text-xs text-muted-foreground">
            Need help?{" "}
            <a
              href="mailto:support@medicureai.in"
              className="font-medium text-primary hover:underline"
            >
              <Mail className="inline h-3 w-3" /> Contact support
            </a>
          </p>
        </Card>
      </div>
    </div>
  );
}
