import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, Eye, EyeOff, Heart, Info, Lock, Mail, Shield, Sparkles, Star, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, roleDashboardPath } from "@/context/AuthContext";
import { apiErrorMessage } from "@/services/api";
import { QUICK_LOGIN, QUICK_LOGIN_PASSWORD, ROLE_LABELS } from "@/data/demo";
import type { Role } from "@/types";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});
type FormData = z.infer<typeof schema>;

const TRUST_BADGES = [
  { icon: Shield, text: "HIPAA-style consent" },
  { icon: Lock, text: "JWT encrypted" },
  { icon: Star, text: "Doctor-reviewed AI" },
  { icon: Users, text: "8 role dashboards" },
];

const STATS = [
  { value: "42+", label: "Hospitals" },
  { value: "18K+", label: "Users" },
  { value: "100%", label: "Consent-first" },
];

export default function Login() {
  const { login, loginAsRole } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [quickLoading, setQuickLoading] = useState<Role | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const { register, handleSubmit, setError, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setSubmitting(true);
    try {
      const user = await login(data.email, data.password);
      toast.success(`Welcome back, ${user.name.split(" ")[0]}!`);
      navigate(roleDashboardPath(user.role));
    } catch (e) {
      setError("password", { message: apiErrorMessage(e, "Invalid email or password") });
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (role: Role) => {
    setQuickLoading(role);
    try {
      const user = await loginAsRole(role);
      toast.success(`Signed in as ${ROLE_LABELS[user.role]}`);
      navigate(roleDashboardPath(user.role));
    } catch (e) {
      toast.error(apiErrorMessage(e, "Demo login failed. Run the seed script first."));
    } finally {
      setQuickLoading(null);
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* ── Left brand panel ───────────────────────────────────────────── */}
      <div className="relative hidden w-1/2 overflow-hidden lg:flex lg:flex-col lg:justify-between bg-[#0A1628] p-12">
        {/* Background pattern */}
        <div className="absolute inset-0 opacity-30"
          style={{ backgroundImage: "radial-gradient(circle at 20% 50%, #0D9488 0%, transparent 50%), radial-gradient(circle at 80% 20%, #0F2747 0%, transparent 50%), radial-gradient(circle at 60% 80%, #0D9488 0%, transparent 40%)" }}
        />

        {/* Decorative circles */}
        <div className="absolute -right-20 -top-20 h-80 w-80 rounded-full border border-white/5 opacity-60" />
        <div className="absolute -right-10 -top-10 h-60 w-60 rounded-full border border-white/5 opacity-60" />
        <div className="absolute -left-20 bottom-20 h-64 w-64 rounded-full border border-teal/10 opacity-40" />

        {/* Logo */}
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal to-secondary shadow-lg shadow-secondary/30">
              <Heart className="h-6 w-6 text-white" fill="white" />
            </div>
            <div>
              <span className="text-xl font-bold text-white tracking-tight">Medicure AI</span>
              <div className="text-[11px] font-medium text-white/40 tracking-widest uppercase">Healthcare Platform</div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="relative z-10 space-y-10">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal/30 bg-teal/10 px-4 py-1.5">
              <Sparkles className="h-3.5 w-3.5 text-secondary" />
              <span className="text-xs font-semibold text-secondary">AI-Powered Healthcare</span>
            </div>
            <h1 className="text-4xl font-bold leading-tight text-white">
              Healthcare where patients stay in <span className="text-secondary">control</span> of their data.
            </h1>
            <p className="text-base text-white/60 leading-relaxed max-w-sm">
              Consent-first access, AI-assisted summaries always reviewed by a qualified doctor, and full audit trails across hospitals, doctors, labs and pharmacies.
            </p>
          </div>

          {/* Trust badges */}
          <div className="grid grid-cols-2 gap-3">
            {TRUST_BADGES.map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-sm">
                <div className="rounded-lg bg-secondary/20 p-1.5">
                  <Icon className="h-3.5 w-3.5 text-secondary" />
                </div>
                <span className="text-xs font-medium text-white/80">{text}</span>
              </div>
            ))}
          </div>

          {/* Stats */}
          <div className="flex items-center gap-8">
            {STATS.map(s => (
              <div key={s.label}>
                <div className="text-2xl font-bold text-white">{s.value}</div>
                <div className="text-xs text-white/40">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="relative z-10 text-xs text-white/25">
          © 2026 Medicure AI · Demo build · All data fictional
        </div>
      </div>

      {/* ── Right form panel ───────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col justify-center bg-background px-6 py-10 sm:px-10 lg:px-16 xl:px-24">
        {/* Mobile logo */}
        <div className="mb-8 flex items-center gap-3 lg:hidden">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary shadow-md">
            <Heart className="h-5 w-5 text-white" fill="white" />
          </div>
          <span className="text-lg font-bold tracking-tight">Medicure AI</span>
        </div>

        <div className="mx-auto w-full max-w-sm">
          {/* Header */}
          <div className="mb-8 space-y-1">
            <h2 className="text-3xl font-bold tracking-tight text-foreground">Welcome back</h2>
            <p className="text-sm text-muted-foreground">Sign in to your Medicure AI account</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {/* Email */}
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-sm font-semibold">Email address</Label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="you@hospital.in"
                  autoComplete="email"
                  className="h-12 pl-10 text-sm"
                  {...register("email")}
                />
              </div>
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-sm font-semibold">Password</Label>
                <a href="#" className="text-xs font-medium text-primary hover:underline">Forgot password?</a>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="h-12 pl-10 pr-11 text-sm"
                  {...register("password")}
                />
                <button
                  type="button"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowPassword(v => !v)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
            </div>

            {/* Submit */}
            <Button
              type="submit"
              className="h-12 w-full text-sm font-semibold shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all"
              disabled={submitting}
            >
              {submitting ? (
                <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Signing in…</>
              ) : (
                <>Sign in <ArrowRight className="h-4 w-4" /></>
              )}
            </Button>
          </form>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-background px-3 text-xs text-muted-foreground">or sign in with a demo account</span>
            </div>
          </div>

          {/* Quick login */}
          <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Info className="h-3.5 w-3.5" />
              Password for all demo accounts: <code className="rounded bg-muted px-1.5 py-0.5 font-mono font-semibold text-foreground">{QUICK_LOGIN_PASSWORD}</code>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {QUICK_LOGIN.map(c => (
                <button
                  key={c.role}
                  onClick={() => quickLogin(c.role)}
                  disabled={quickLoading !== null}
                  className="flex h-9 items-center justify-center rounded-xl border border-border bg-background text-xs font-medium text-foreground transition-all hover:border-primary/50 hover:bg-primary/5 hover:text-primary disabled:opacity-60"
                >
                  {quickLoading === c.role
                    ? <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                    : ROLE_LABELS[c.role]}
                </button>
              ))}
            </div>
          </div>

          {/* Register link */}
          <p className="mt-6 text-center text-sm text-muted-foreground">
            New to Medicure AI?{" "}
            <Link to="/register" className="font-semibold text-primary hover:underline">Create an account</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
