/**
 * /verify-email  — shown after registration when email verification is required.
 *
 * Firebase can be configured to enforce email verification before sign-in. This
 * page tells the user to check their inbox and lets them resend the verification
 * email or continue if they've already verified.
 */
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Heart, Mail, RefreshCw, ArrowRight, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { sendEmailVerification, reload } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";

export default function VerifyEmail() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [resending, setResending]   = useState(false);
  const [checking,  setChecking]    = useState(false);

  const firebaseUser = auth.currentUser;

  const handleResend = async () => {
    if (!firebaseUser) {
      toast.error("No Firebase session. Please sign in again.");
      return;
    }
    setResending(true);
    try {
      await sendEmailVerification(firebaseUser);
      toast.success("Verification email resent. Check your inbox.");
    } catch {
      toast.error("Could not resend email. Wait a minute and try again.");
    } finally {
      setResending(false);
    }
  };

  const handleCheckVerified = async () => {
    if (!firebaseUser) {
      toast.error("No Firebase session. Please sign in again.");
      return;
    }
    setChecking(true);
    try {
      await reload(firebaseUser);
      if (firebaseUser.emailVerified) {
        toast.success("Email verified! Redirecting…");
        navigate("/app");
      } else {
        toast.error("Email not yet verified. Please check your inbox.");
      }
    } catch {
      toast.error("Could not check verification status.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="mb-10 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary shadow-md">
            <Heart className="h-5 w-5 text-white" fill="white" />
          </div>
          <span className="text-lg font-bold tracking-tight">Medicure AI</span>
        </div>

        <div className="rounded-2xl border border-border bg-card p-8 shadow-sm">
          {/* Icon */}
          <div className="mb-5 flex items-center justify-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <Mail className="h-8 w-8 text-primary" />
            </div>
          </div>

          <h1 className="text-center text-2xl font-bold tracking-tight">Verify your email</h1>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            We sent a verification link to{" "}
            <span className="font-semibold text-foreground">
              {user?.email ?? firebaseUser?.email ?? "your email address"}
            </span>
            . Click the link in that email to continue.
          </p>

          <div className="mt-6 space-y-3">
            <Button
              className="h-11 w-full font-semibold"
              onClick={handleCheckVerified}
              disabled={checking || resending}
            >
              {checking ? (
                <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Checking…</>
              ) : (
                <><CheckCircle2 className="h-4 w-4" /> I've verified my email</>
              )}
            </Button>

            <Button
              variant="outline"
              className="h-11 w-full font-medium"
              onClick={handleResend}
              disabled={resending || checking}
            >
              {resending ? (
                <><div className="h-4 w-4 animate-spin rounded-full border-2 border-primary/30 border-t-primary" /> Resending…</>
              ) : (
                <><RefreshCw className="h-4 w-4" /> Resend verification email</>
              )}
            </Button>
          </div>

          <div className="mt-6 rounded-xl border border-border bg-muted/20 p-3.5 text-xs text-muted-foreground">
            <strong>Tip:</strong> Check your spam or junk folder if you don't see the email
            within a few minutes. The link expires after 24 hours.
          </div>

          <div className="mt-5 flex items-center justify-between text-sm">
            <button
              type="button"
              onClick={() => logout().then(() => navigate("/login"))}
              className="text-muted-foreground hover:text-foreground"
            >
              Sign out
            </button>
            <Link
              to="/login"
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
            >
              Back to sign in <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
