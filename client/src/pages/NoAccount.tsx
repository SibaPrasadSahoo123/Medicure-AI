/**
 * /no-account
 *
 * Shown when a Firebase session exists but no Medicure AI account is found
 * in MongoDB for that email. This happens when:
 *   - A staff member's Firebase account was created but the Hospital Admin
 *     hasn't provisioned their Medicure account yet.
 *   - A leftover Firebase account from a failed previous registration.
 *
 * The user can:
 *  1. Go register with the correct role.
 *  2. Contact their Hospital Admin.
 *  3. Sign out.
 */
import { UserX, LogOut, ArrowRight, Users } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { auth } from "@/lib/firebase";

export default function NoAccount() {
  const { logout } = useAuth();
  const navigate   = useNavigate();

  const firebaseEmail = auth.currentUser?.email;

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <div className="w-full max-w-md">
        <Card className="p-8 text-center shadow-sm">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-orange-100">
            <UserX className="h-8 w-8 text-orange-600" />
          </div>

          <h1 className="text-2xl font-bold tracking-tight">No Medicure Account Found</h1>

          <p className="mt-3 text-sm text-muted-foreground">
            Your Firebase account
            {firebaseEmail && (
              <> (<strong>{firebaseEmail}</strong>)</>
            )}{" "}
            is not linked to any Medicure AI profile.
          </p>

          <div className="mt-6 rounded-xl border border-border bg-muted/20 p-4 text-left text-sm">
            <p className="font-semibold text-foreground">Possible reasons:</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted-foreground">
              <li>Your account registration was not completed.</li>
              <li>
                You are a staff member (Doctor, Nurse, Lab Staff, Pharmacist) and your
                Hospital Admin has not yet created your Medicure account.
              </li>
              <li>You signed in with a different email than the one registered.</li>
            </ul>
          </div>

          <div className="mt-6 flex flex-col gap-2.5">
            <Button asChild className="w-full gap-2">
              <Link to="/register">
                <ArrowRight className="h-4 w-4" />
                Register a new account
              </Link>
            </Button>

            <div className="rounded-xl border border-border bg-muted/10 px-4 py-3 text-xs text-muted-foreground">
              <Users className="mb-1 inline h-3.5 w-3.5" />{" "}
              If you are hospital staff, ask your Hospital Admin to create your account
              from the Staff Management section.
            </div>

            <Button variant="outline" className="w-full gap-2" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
              Sign out and try a different account
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
