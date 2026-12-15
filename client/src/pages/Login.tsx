import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowRight, Eye, EyeOff, Heart, Lock, Mail,
  Shield, Sparkles, ChevronRight, CheckCircle2,
  Stethoscope, UserCircle, Building2, FlaskConical,
  Pill, Baby, UserCog, Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, firebaseErrorMessage } from "@/context/AuthContext";
import { getDashboardRoute, validateRoleAccess } from "@/lib/roles";
import type { Role } from "@/types";

// ── Role definitions ─────────────────────────────────────────────────────────

type SelectableRole = Extract<
  Role,
  "patient" | "doctor" | "nurse" | "caregiver" | "hospital_admin" | "laboratory_staff" | "pharmacist" | "super_admin"
>;

interface RoleCard {
  role: SelectableRole;
  label: string;
  shortLabel: string;
  description: string;
  Icon: React.ElementType;
  color: string;        // Tailwind bg class for icon bg
  borderColor: string;  // Tailwind border class when selected
  textColor: string;
}

const ROLE_CARDS: RoleCard[] = [
  {
    role: "patient",
    label: "Patient",
    shortLabel: "Patient",
    description: "Manage records & appointments",
    Icon: UserCircle,
    color: "bg-blue-500/15",
    borderColor: "border-blue-500",
    textColor: "text-blue-600",
  },
  {
    role: "doctor",
    label: "Doctor",
    shortLabel: "Doctor",
    description: "Consult patients & prescribe",
    Icon: Stethoscope,
    color: "bg-teal-500/15",
    borderColor: "border-teal-500",
    textColor: "text-teal-600",
  },
  {
    role: "nurse",
    label: "Nurse",
    shortLabel: "Nurse",
    description: "Patient care & monitoring",
    Icon: Users,
    color: "bg-pink-500/15",
    borderColor: "border-pink-500",
    textColor: "text-pink-600",
  },
  {
    role: "caregiver",
    label: "Caregiver",
    shortLabel: "Caregiver",
    description: "Assist & monitor patients",
    Icon: Baby,
    color: "bg-purple-500/15",
    borderColor: "border-purple-500",
    textColor: "text-purple-600",
  },
  {
    role: "hospital_admin",
    label: "Hospital Admin",
    shortLabel: "Admin",
    description: "Manage hospital & staff",
    Icon: Building2,
    color: "bg-orange-500/15",
    borderColor: "border-orange-500",
    textColor: "text-orange-600",
  },
  {
    role: "laboratory_staff",
    label: "Lab Staff",
    shortLabel: "Lab",
    description: "Process lab orders & results",
    Icon: FlaskConical,
    color: "bg-cyan-500/15",
    borderColor: "border-cyan-500",
    textColor: "text-cyan-600",
  },
  {
    role: "pharmacist",
    label: "Pharmacist",
    shortLabel: "Pharma",
    description: "Dispense medications",
    Icon: Pill,
    color: "bg-green-500/15",
    borderColor: "border-green-500",
    textColor: "text-green-600",
  },
  {
    role: "super_admin",
    label: "Super Admin",
    shortLabel: "Super",
    description: "Platform administration",
    Icon: UserCog,
    color: "bg-slate-500/15",
    borderColor: "border-slate-500",
    textColor: "text-slate-600",
  },
];

// ── Form schema ──────────────────────────────────────────────────────────────

const schema = z.object({
  email:    z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});
type FormData = z.infer<typeof schema>;

// ── Google icon ──────────────────────────────────────────────────────────────

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}

// ── Component ────────────────────────────────────────────────────────────────

export default function Login() {
  const { firebaseEmailLogin, googleSignIn, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname;

  const [selectedRole, setSelectedRole] = useState<SelectableRole | null>(null);
  const [submitting,   setSubmitting]   = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const { register, handleSubmit, setError, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const selectedCard = ROLE_CARDS.find((c) => c.role === selectedRole);

  // ── Handlers ────────────────────────────────────────────────────────────

  const onSubmit = async (data: FormData) => {
    if (!selectedRole) {
      toast.error("Please select your role before signing in.");
      return;
    }
    setSubmitting(true);
    try {
      const user = await firebaseEmailLogin(data.email, data.password);

      // Strict role verification: the account's database role must match the
      // role the user selected on this form. We never reassign the stored role
      // and never redirect a mismatched user into the wrong dashboard.
      const result = validateRoleAccess(user, selectedRole);
      if (!result.ok) {
        // Sign back out so the session cannot auto-redirect anywhere.
        await logout();
        toast.error(
          "Your account is not registered under this role. Please select your correct account type."
        );
        return;
      }

      toast.success(`Welcome back, ${user.name.split(" ")[0]}!`);
      navigate(from ?? getDashboardRoute(user.role) ?? "/unauthorized", { replace: true });
    } catch (e) {
      setError("password", { message: firebaseErrorMessage(e) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const user = await googleSignIn();
      toast.success(`Welcome, ${user.name.split(" ")[0]}!`);
      navigate(from ?? getDashboardRoute(user.role) ?? "/unauthorized", { replace: true });
    } catch (e) {
      toast.error(firebaseErrorMessage(e));
    } finally {
      setGoogleLoading(false);
    }
  };

  const anyLoading = submitting || googleLoading;

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="flex min-h-screen">

      {/* ── LEFT — branding panel ─────────────────────────────────────── */}
      <aside className="relative hidden w-5/12 overflow-hidden lg:flex lg:flex-col lg:justify-between bg-[#0A1628] p-12">
        {/* gradient blobs */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 15% 55%, rgba(13,148,136,.35) 0%, transparent 55%)," +
              "radial-gradient(circle at 80% 15%, rgba(15,39,71,.8) 0%, transparent 55%)," +
              "radial-gradient(circle at 65% 85%, rgba(13,148,136,.2) 0%, transparent 45%)",
          }}
        />
        {/* decorative ring */}
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full border border-white/5" />
        <div className="absolute -right-12 -top-12 h-72 w-72 rounded-full border border-white/5" />

        {/* Logo */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-teal-600 shadow-lg shadow-teal-900/40">
            <Heart className="h-6 w-6 text-white" fill="white" />
          </div>
          <div>
            <p className="text-xl font-bold tracking-tight text-white">Medicure AI</p>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-white/40">
              Healthcare Platform
            </p>
          </div>
        </div>

        {/* Hero text */}
        <div className="relative z-10 space-y-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-4 py-1.5">
            <Sparkles className="h-3.5 w-3.5 text-teal-400" />
            <span className="text-xs font-semibold text-teal-300">AI-Powered Healthcare</span>
          </div>

          <div>
            <h1 className="text-[2.4rem] font-extrabold leading-tight tracking-tight text-white">
              Healthcare,{" "}
              <span className="bg-gradient-to-r from-teal-300 to-teal-500 bg-clip-text text-transparent">
                Connected
              </span>{" "}
              <br />and Intelligent.
            </h1>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/55">
              Consent-first access, AI-assisted clinical summaries reviewed by qualified doctors,
              and end-to-end audit trails across hospitals, clinics, labs and pharmacies.
            </p>
          </div>

          {/* feature pills */}
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { icon: Shield, text: "HIPAA-style consent" },
              { icon: Lock,   text: "Firebase encrypted" },
              { icon: CheckCircle2, text: "Doctor-reviewed AI" },
              { icon: Users,  text: "8 role dashboards" },
            ].map(({ icon: Icon, text }) => (
              <div
                key={text}
                className="flex items-center gap-2.5 rounded-xl border border-white/8 bg-white/5 px-3.5 py-2.5 backdrop-blur-sm"
              >
                <div className="rounded-lg bg-teal-500/20 p-1.5">
                  <Icon className="h-3.5 w-3.5 text-teal-400" />
                </div>
                <span className="text-xs font-medium text-white/75">{text}</span>
              </div>
            ))}
          </div>

          {/* stats */}
          <div className="flex gap-8 pt-2">
            {[
              { n: "42+",  label: "Hospitals" },
              { n: "18K+", label: "Users" },
              { n: "100%", label: "Consent-first" },
            ].map(({ n, label }) => (
              <div key={label}>
                <p className="text-2xl font-bold text-white">{n}</p>
                <p className="text-xs text-white/35">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-white/20">
          © 2026 Medicure AI · Healthcare Management Platform
        </p>
      </aside>

      {/* ── RIGHT — form panel ────────────────────────────────────────── */}
      <main className="flex flex-1 flex-col justify-center overflow-y-auto bg-background px-6 py-10 sm:px-10 lg:px-14 xl:px-20">
        {/* Mobile logo */}
        <div className="mb-8 flex items-center gap-2.5 lg:hidden">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary shadow">
            <Heart className="h-4.5 w-4.5 text-white" fill="white" />
          </div>
          <span className="text-base font-bold tracking-tight">Medicure AI</span>
        </div>

        <div className="mx-auto w-full max-w-[26rem]">

          {/* Heading */}
          <div className="mb-7">
            <h2 className="text-3xl font-bold tracking-tight">Welcome back</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Select your role, then sign in to your account.
            </p>
          </div>

          {/* ── ROLE SELECTOR ─────────────────────────────────────────── */}
          <div className="mb-6">
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Select your role
            </p>
            <div className="grid grid-cols-4 gap-2">
              {ROLE_CARDS.map((card) => {
                const isSelected = selectedRole === card.role;
                return (
                  <button
                    key={card.role}
                    type="button"
                    onClick={() => setSelectedRole(card.role)}
                    disabled={anyLoading}
                    className={[
                      "group flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition-all duration-150",
                      isSelected
                        ? `${card.borderColor} border-2 bg-background shadow-sm`
                        : "border-border bg-muted/30 hover:border-border/70 hover:bg-muted/60",
                    ].join(" ")}
                  >
                    <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${card.color}`}>
                      <card.Icon
                        className={`h-4 w-4 ${isSelected ? card.textColor : "text-muted-foreground group-hover:text-foreground"}`}
                      />
                    </div>
                    <span
                      className={`text-[10px] font-semibold leading-none ${
                        isSelected ? card.textColor : "text-muted-foreground"
                      }`}
                    >
                      {card.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected role banner */}
            {selectedCard && (
              <div
                className={`mt-3 flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 ${selectedCard.borderColor} border-opacity-40 bg-background`}
              >
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${selectedCard.color}`}>
                  <selectedCard.Icon className={`h-4 w-4 ${selectedCard.textColor}`} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-foreground">
                    Signing in as{" "}
                    <span className={selectedCard.textColor}>{selectedCard.label}</span>
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {selectedCard.description}
                  </p>
                </div>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
              </div>
            )}
          </div>

          {/* ── GOOGLE ────────────────────────────────────────────────── */}
          <Button
            type="button"
            variant="outline"
            className="mb-5 h-11 w-full gap-2 font-medium"
            onClick={handleGoogleSignIn}
            disabled={anyLoading}
          >
            {googleLoading ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            ) : (
              <GoogleIcon className="h-4.5 w-4.5" />
            )}
            Continue with Google
          </Button>

          {/* divider */}
          <div className="relative mb-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-background px-3 text-xs text-muted-foreground">
                or sign in with email
              </span>
            </div>
          </div>

          {/* ── EMAIL / PASSWORD FORM ─────────────────────────────────── */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {/* Email */}
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-sm font-semibold">
                Email address
              </Label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder={
                    selectedRole === "doctor"   ? "doctor@hospital.in"   :
                    selectedRole === "patient"  ? "patient@example.com"  :
                    "you@example.com"
                  }
                  autoComplete="email"
                  className="h-11 pl-10 text-sm"
                  disabled={anyLoading}
                  {...register("email")}
                />
              </div>
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-sm font-semibold">Password</Label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-primary hover:underline"
                  tabIndex={anyLoading ? -1 : 0}
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="h-11 pl-10 pr-11 text-sm"
                  disabled={anyLoading}
                  {...register("password")}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              )}
            </div>

            {/* Submit */}
            <Button
              type="submit"
              className="h-11 w-full font-semibold shadow-md shadow-primary/20 transition-all hover:shadow-primary/30"
              disabled={anyLoading}
            >
              {submitting ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Signing in…
                </>
              ) : (
                <>
                  {selectedCard
                    ? `Sign in as ${selectedCard.label}`
                    : "Sign in"}
                  <ArrowRight className="ml-1 h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          {/* Register link */}
          <p className="mt-6 text-center text-sm text-muted-foreground">
            New to Medicure AI?{" "}
            <Link to="/register" className="font-semibold text-primary hover:underline">
              Create an account
            </Link>
          </p>

          {/* Staff note */}
          <p className="mt-3 text-center text-xs text-muted-foreground/70">
            Doctor, Nurse, Lab & Pharmacy staff accounts are created by your Hospital Admin.
          </p>
        </div>
      </main>
    </div>
  );
}
