/**
 * Register.tsx — multi-step, role-aware registration page.
 *
 * BUSINESS LOGIC IS UNCHANGED — only the visual shell, left-panel
 * design, and role-card styling have been updated.
 *
 * Step 1: Pick a registrable role (Patient, Caregiver, Hospital Admin).
 * Step 2: Fill role-specific fields.
 *
 * Doctor / Nurse / Lab / Pharmacist accounts are provisioned by a
 * Hospital Admin — the UI shows an informational card for those roles
 * and redirects them to login.
 *
 * Super Admin accounts are never self-registered.
 *
 * Photo attribution: doctor-photo-alt.jpg — Unsplash License.
 * See public/IMAGE-CREDITS.md.
 */
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  ArrowLeft, ArrowRight, BadgeCheck, Building2, Check, Eye, EyeOff,
  FlaskConical, HeartHandshake, HeartPulse, Info, Lock, Mail, Phone,
  Pill, Shield, Sparkles, Stethoscope, User, UserCircle, Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, roleDashboardPath, firebaseErrorMessage } from "@/context/AuthContext";

// ─────────────────────────────────────────────────────────────────────────────
//  Role configuration  (unchanged from original)
// ─────────────────────────────────────────────────────────────────────────────

type SelfRegRole = "patient" | "caregiver" | "hospital_admin";
type InfoRole    = "doctor" | "nurse" | "laboratory_staff" | "pharmacist";
type AnyRole     = SelfRegRole | InfoRole;

interface RoleOption {
  role: AnyRole;
  label: string;
  description: string;
  Icon: React.ElementType;
  color: string;          // icon bg
  textColor: string;      // icon fg
  chipColor: string;      // selected chip accent
  selfReg: boolean;
}

const ROLE_OPTIONS: RoleOption[] = [
  {
    role: "patient", label: "Patient",
    description: "Manage appointments and health records",
    Icon: UserCircle,
    color: "bg-[#1769AA]/12", textColor: "text-[#1769AA]",
    chipColor: "ring-[#1769AA]/30 bg-[#1769AA]/8",
    selfReg: true,
  },
  {
    role: "caregiver", label: "Caregiver",
    description: "Assist an authorised patient with their care",
    Icon: HeartHandshake,
    color: "bg-purple-500/12", textColor: "text-purple-600",
    chipColor: "ring-purple-400/30 bg-purple-50/60",
    selfReg: true,
  },
  {
    role: "hospital_admin", label: "Hospital Admin",
    description: "Register your hospital and manage staff",
    Icon: Building2,
    color: "bg-orange-500/12", textColor: "text-orange-600",
    chipColor: "ring-orange-400/30 bg-orange-50/60",
    selfReg: true,
  },
  {
    role: "doctor", label: "Doctor",
    description: "Account created by your Hospital Admin",
    Icon: Stethoscope,
    color: "bg-[#16B8A6]/12", textColor: "text-[#0E8276]",
    chipColor: "ring-[#16B8A6]/30 bg-[#16B8A6]/8",
    selfReg: false,
  },
  {
    role: "nurse", label: "Nurse",
    description: "Account created by your Hospital Admin",
    Icon: Users,
    color: "bg-pink-500/12", textColor: "text-pink-600",
    chipColor: "ring-pink-400/30 bg-pink-50/60",
    selfReg: false,
  },
  {
    role: "laboratory_staff", label: "Laboratory Staff",
    description: "Account created by your Hospital Admin",
    Icon: FlaskConical,
    color: "bg-cyan-500/12", textColor: "text-cyan-700",
    chipColor: "ring-cyan-400/30 bg-cyan-50/60",
    selfReg: false,
  },
  {
    role: "pharmacist", label: "Pharmacist",
    description: "Account created by your Hospital Admin",
    Icon: Pill,
    color: "bg-green-500/12", textColor: "text-green-700",
    chipColor: "ring-green-400/30 bg-green-50/60",
    selfReg: false,
  },
];

// ─────────────────────────────────────────────────────────────────────────────
//  Zod schemas  (unchanged from original)
// ─────────────────────────────────────────────────────────────────────────────

const baseSchema = z.object({
  name:     z.string().min(2, "Full name is required"),
  email:    z.string().email("Enter a valid email address"),
  phone:    z.string().min(7, "Enter a valid phone number"),
  password: z.string().min(8, "At least 8 characters").regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
    "Must contain uppercase, lowercase and a number"
  ),
  confirm:  z.string(),
  consent:  z.literal(true, { errorMap: () => ({ message: "You must agree to continue" }) }),
});

const patientSchema = baseSchema.extend({
  role: z.literal("patient"),
}).refine((d) => d.password === d.confirm, {
  message: "Passwords do not match", path: ["confirm"],
});

const caregiverSchema = baseSchema.extend({
  role:     z.literal("caregiver"),
  relation: z.string().min(2, "Please describe your relationship to the patient"),
}).refine((d) => d.password === d.confirm, {
  message: "Passwords do not match", path: ["confirm"],
});

const hospitalAdminSchema = baseSchema.extend({
  role:              z.literal("hospital_admin"),
  hospitalName:      z.string().min(2, "Hospital name is required"),
  hospitalRegNumber: z.string().min(2, "Registration number is required"),
}).refine((d) => d.password === d.confirm, {
  message: "Passwords do not match", path: ["confirm"],
});

// ─────────────────────────────────────────────────────────────────────────────
//  Small reusable pieces
// ─────────────────────────────────────────────────────────────────────────────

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

function PasswordStrength({ password }: { password: string }) {
  const checks = [
    { label: "8+ characters",  pass: password.length >= 8 },
    { label: "Uppercase",      pass: /[A-Z]/.test(password) },
    { label: "Lowercase",      pass: /[a-z]/.test(password) },
    { label: "Number",         pass: /\d/.test(password) },
  ];
  const score = checks.filter((c) => c.pass).length;
  const bar   = ["bg-destructive", "bg-orange-400", "bg-yellow-400", "bg-teal-400", "bg-green-500"][score];
  if (!password) return null;
  return (
    <div className="mt-1.5 space-y-1.5">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${i <= score ? bar : "bg-muted"}`} />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
        {checks.map((c) => (
          <span key={c.label} className={`flex items-center gap-1 text-[10px] ${c.pass ? "text-green-600" : "text-muted-foreground"}`}>
            <Check className={`h-2.5 w-2.5 ${c.pass ? "opacity-100" : "opacity-30"}`} />
            {c.label}
          </span>
        ))}
      </div>
    </div>
  );
}

interface BaseFieldsProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  reg: any; errors: any; watchPassword: string;
  showPassword: boolean; setShowPassword: (v: boolean | ((p: boolean) => boolean)) => void;
  showConfirm: boolean; setShowConfirm: (v: boolean | ((p: boolean) => boolean)) => void;
  disabled: boolean;
}

function BaseFields({ reg, errors, watchPassword, showPassword, setShowPassword, showConfirm, setShowConfirm, disabled }: BaseFieldsProps) {
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="name" className="text-sm font-semibold text-[#142D4E]">Full name</Label>
        <div className="relative">
          <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <Input id="name" placeholder="Riya Sharma" className="h-11 pl-10 focus:ring-[#1769AA]" disabled={disabled} {...reg("name")} />
        </div>
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="email" className="text-sm font-semibold text-[#142D4E]">Email address</Label>
        <div className="relative">
          <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <Input id="email" type="email" placeholder="you@example.com" className="h-11 pl-10" disabled={disabled} {...reg("email")} />
        </div>
        {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="phone" className="text-sm font-semibold text-[#142D4E]">Phone number</Label>
        <div className="relative">
          <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <Input id="phone" placeholder="+91 98765 43210" className="h-11 pl-10" disabled={disabled} {...reg("phone")} />
        </div>
        {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password" className="text-sm font-semibold text-[#142D4E]">Password</Label>
        <div className="relative">
          <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <Input id="password" type={showPassword ? "text" : "password"} placeholder="Min. 8 characters"
            className="h-11 pl-10 pr-11" disabled={disabled} {...reg("password")} />
          <button type="button" tabIndex={-1}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#142D4E]"
            onClick={() => setShowPassword((v) => !v)}>
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <PasswordStrength password={watchPassword} />
        {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="confirm" className="text-sm font-semibold text-[#142D4E]">Confirm password</Label>
        <div className="relative">
          <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <Input id="confirm" type={showConfirm ? "text" : "password"} placeholder="Repeat your password"
            className="h-11 pl-10 pr-11" disabled={disabled} {...reg("confirm")} />
          <button type="button" tabIndex={-1}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#142D4E]"
            onClick={() => setShowConfirm((v) => !v)}>
            {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.confirm && <p className="text-xs text-destructive">{errors.confirm.message}</p>}
      </div>
    </>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ConsentField({ reg, error, disabled }: { reg: any; error?: string; disabled: boolean }) {
  return (
    <>
      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-[#F5F9FC] px-4 py-3 transition-colors hover:bg-[#EAF3FA]/60">
        <input type="checkbox" className="mt-0.5 h-4 w-4 cursor-pointer rounded border-input accent-[#1769AA]" disabled={disabled} {...reg("consent")} />
        <span className="text-xs leading-relaxed text-[#64748B]">
          I agree to Medicure AI's consent-first data policy. I understand this platform stores
          fictional demo data only and no real medical records are held.
        </span>
      </label>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Role-specific forms  (logic unchanged, only loading-spinner refined)
// ─────────────────────────────────────────────────────────────────────────────

function PatientForm({ onDone, googleSignIn }: { onDone: () => void; googleSignIn: () => Promise<void> }) {
  const { register: registerFn } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting]     = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPw, setShowPw]             = useState(false);
  const [showCf, setShowCf]             = useState(false);

  const { register, handleSubmit, watch, formState: { errors } } = useForm<z.infer<typeof patientSchema>>({
    resolver: zodResolver(patientSchema),
    defaultValues: { role: "patient" },
  });

  const onSubmit = async (data: z.infer<typeof patientSchema>) => {
    setSubmitting(true);
    try {
      const user = await registerFn({ name: data.name, email: data.email, password: data.password, role: "patient", phone: data.phone });
      toast.success(`Welcome, ${user.name.split(" ")[0]}! Account created.`);
      navigate(roleDashboardPath(user.role), { replace: true });
    } catch (e) { toast.error(firebaseErrorMessage(e)); }
    finally { setSubmitting(false); }
  };

  const handleGoogle = async () => {
    setGoogleLoading(true);
    try { await googleSignIn(); }
    catch (e) { toast.error(firebaseErrorMessage(e)); }
    finally { setGoogleLoading(false); }
  };

  const anyLoading = submitting || googleLoading;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <GoogleSignInButton onClick={handleGoogle} loading={googleLoading} disabled={anyLoading} />
      <Divider />
      <input type="hidden" {...register("role")} />
      <BaseFields reg={register} errors={errors} watchPassword={watch("password") || ""}
        showPassword={showPw} setShowPassword={setShowPw}
        showConfirm={showCf} setShowConfirm={setShowCf} disabled={anyLoading} />
      <ConsentField reg={register} error={errors.consent?.message} disabled={anyLoading} />
      <SubmitButton loading={submitting} disabled={anyLoading} label="Create Patient Account" />
      <BackButton onClick={onDone} />
    </form>
  );
}

function CaregiverForm({ onDone }: { onDone: () => void }) {
  const { register: registerFn } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [showCf, setShowCf] = useState(false);

  const { register, handleSubmit, watch, formState: { errors } } = useForm<z.infer<typeof caregiverSchema>>({
    resolver: zodResolver(caregiverSchema),
    defaultValues: { role: "caregiver" },
  });

  const onSubmit = async (data: z.infer<typeof caregiverSchema>) => {
    setSubmitting(true);
    try {
      const user = await registerFn({ name: data.name, email: data.email, password: data.password, role: "caregiver", phone: data.phone });
      toast.success(`Welcome, ${user.name.split(" ")[0]}! Account created.`);
      navigate(roleDashboardPath(user.role), { replace: true });
    } catch (e) { toast.error(firebaseErrorMessage(e)); }
    finally { setSubmitting(false); }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <input type="hidden" {...register("role")} />
      <BaseFields reg={register} errors={errors} watchPassword={watch("password") || ""}
        showPassword={showPw} setShowPassword={setShowPw}
        showConfirm={showCf} setShowConfirm={setShowCf} disabled={submitting} />
      <div className="space-y-1.5">
        <Label htmlFor="relation" className="text-sm font-semibold text-[#142D4E]">Relationship to patient</Label>
        <Input id="relation" placeholder="e.g. Spouse, Parent, Sibling" className="h-11" disabled={submitting} {...register("relation")} />
        {errors.relation && <p className="text-xs text-destructive">{errors.relation.message}</p>}
      </div>
      <div className="flex gap-2.5 rounded-xl border border-[#D9E6F2] bg-[#F5F9FC] px-4 py-3 text-xs text-[#64748B]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1769AA]" />
        After registration, the patient you care for must grant you access from their dashboard.
      </div>
      <ConsentField reg={register} error={errors.consent?.message} disabled={submitting} />
      <SubmitButton loading={submitting} disabled={submitting} label="Create Caregiver Account" />
      <BackButton onClick={onDone} />
    </form>
  );
}

function HospitalAdminForm({ onDone }: { onDone: () => void }) {
  const { register: registerFn } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [showCf, setShowCf] = useState(false);

  const { register, handleSubmit, watch, formState: { errors } } = useForm<z.infer<typeof hospitalAdminSchema>>({
    resolver: zodResolver(hospitalAdminSchema),
    defaultValues: { role: "hospital_admin" },
  });

  const onSubmit = async (data: z.infer<typeof hospitalAdminSchema>) => {
    setSubmitting(true);
    try {
      const user = await registerFn({
        name: data.name, email: data.email, password: data.password,
        role: "hospital_admin", phone: data.phone,
        hospitalName: data.hospitalName, hospitalRegNumber: data.hospitalRegNumber,
      });
      toast.success(`Welcome, ${user.name.split(" ")[0]}! Your hospital registration is pending approval.`);
      navigate(roleDashboardPath(user.role), { replace: true });
    } catch (e) { toast.error(firebaseErrorMessage(e)); }
    finally { setSubmitting(false); }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <input type="hidden" {...register("role")} />
      <BaseFields reg={register} errors={errors} watchPassword={watch("password") || ""}
        showPassword={showPw} setShowPassword={setShowPw}
        showConfirm={showCf} setShowConfirm={setShowCf} disabled={submitting} />
      <div className="space-y-3 rounded-xl border border-[#D9E6F2] bg-[#F5F9FC] p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Hospital details</p>
        <div className="space-y-1.5">
          <Label htmlFor="hospitalName" className="text-sm font-semibold text-[#142D4E]">Hospital name</Label>
          <Input id="hospitalName" placeholder="e.g. Apollo Hospital Bhubaneswar" className="h-11" disabled={submitting} {...register("hospitalName")} />
          {errors.hospitalName && <p className="text-xs text-destructive">{errors.hospitalName.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="hospitalRegNumber" className="text-sm font-semibold text-[#142D4E]">Registration number</Label>
          <Input id="hospitalRegNumber" placeholder="e.g. HOSP-OD-2024-001" className="h-11" disabled={submitting} {...register("hospitalRegNumber")} />
          {errors.hospitalRegNumber && <p className="text-xs text-destructive">{errors.hospitalRegNumber.message}</p>}
        </div>
        <p className="text-xs text-[#64748B]">
          Hospital status will be <strong>pending</strong> until approved by a Super Admin.
        </p>
      </div>
      <ConsentField reg={register} error={errors.consent?.message} disabled={submitting} />
      <SubmitButton loading={submitting} disabled={submitting} label="Register Hospital Admin" />
      <BackButton onClick={onDone} />
    </form>
  );
}

function StaffInfoCard({ role, onDone }: { role: InfoRole; onDone: () => void }) {
  const option = ROLE_OPTIONS.find((o) => o.role === role)!;
  return (
    <div className="rounded-2xl border border-[#D9E6F2] bg-[#F5F9FC]/60 p-6 text-center">
      <div className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl ${option.color}`}>
        <option.Icon className={`h-7 w-7 ${option.textColor}`} />
      </div>
      <h3 className="text-lg font-bold text-[#142D4E]">{option.label} Account</h3>
      <p className="mt-2 text-sm text-[#64748B]">
        {option.label} accounts are provisioned by your Hospital Admin. You cannot
        self-register for this role.
      </p>
      <div className="mt-4 rounded-xl border border-[#D9E6F2] bg-white p-3 text-left text-xs text-[#64748B]">
        <p className="font-semibold text-[#142D4E]">What to do next:</p>
        <ol className="mt-1 list-decimal space-y-1 pl-4">
          <li>Contact your Hospital Admin and ask them to create your account.</li>
          <li>You will receive an email with your credentials.</li>
          <li>Return here and sign in normally.</li>
        </ol>
      </div>
      <div className="mt-5 flex flex-col gap-2">
        <Link to="/login">
          <Button className="w-full bg-gradient-to-r from-[#1769AA] to-[#16B8A6] font-semibold text-white">
            Go to Sign In <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
        <BackButton onClick={onDone} />
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Shared form micro-components
// ─────────────────────────────────────────────────────────────────────────────

function GoogleSignInButton({ onClick, loading, disabled }: { onClick: () => void; loading: boolean; disabled: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-11 w-full items-center justify-center gap-3 rounded-xl border border-[#D9E6F2] bg-white font-medium text-[#142D4E] shadow-sm transition-all hover:border-[#B9CDE0] hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {loading
        ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#1769AA]/30 border-t-[#1769AA]" />
        : <GoogleIcon className="h-4 w-4" />}
      Continue with Google
    </button>
  );
}

function Divider() {
  return (
    <div className="relative my-1">
      <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-[#D9E6F2]" /></div>
      <div className="relative flex justify-center">
        <span className="bg-background px-3 text-xs text-[#64748B]">or register with email</span>
      </div>
    </div>
  );
}

function SubmitButton({ loading, disabled, label }: { loading: boolean; disabled: boolean; label: string }) {
  return (
    <Button
      type="submit"
      disabled={disabled}
      className="btn-press h-11 w-full bg-gradient-to-r from-[#1769AA] to-[#16B8A6] font-semibold text-white shadow-md shadow-[#1769AA]/25"
    >
      {loading
        ? <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Creating account…</>
        : <>{label} <ArrowRight className="h-4 w-4" /></>}
    </Button>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-1 flex w-full items-center justify-center gap-1.5 text-xs text-[#64748B] transition-colors hover:text-[#142D4E]"
    >
      <ArrowLeft className="h-3.5 w-3.5" /> Change role
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Left panel — premium healthcare promotional section with real photo
// ─────────────────────────────────────────────────────────────────────────────

const TRUST_BADGES = [
  { icon: Shield, label: "Consent-first healthcare" },
  { icon: Lock, label: "Secure health records" },
  { icon: Sparkles, label: "AI-assisted healthcare" },
  { icon: BadgeCheck, label: "Human-reviewed summaries" },
];

/** Fallback photo sources — first local, then remote CDN (Unsplash License). */
const DOCTOR_SRCS = [
  "/doctor-photo-alt.jpg",
  "https://images.unsplash.com/photo-1622253692010-333f2da6031d?q=80&w=1100&auto=format&fit=max",
  "/doctor-photo.jpg",
  "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?q=80&w=1100&auto=format&fit=max",
];

function RegisterLeftPanel() {
  const reduced = useReducedMotion();
  const [imgStep, setImgStep] = useState(0);
  const imgFailed = imgStep >= DOCTOR_SRCS.length;

  const FI = reduced
    ? ({ children, ...rest }: { children: React.ReactNode; className?: string }) => <div {...rest}>{children}</div>
    : ({ children, delay = 0, ...rest }: { children: React.ReactNode; delay?: number; className?: string }) => (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay, duration: 0.5, ease: "easeOut" }}
          {...rest}
        >
          {children}
        </motion.div>
      );

  return (
    <aside className="relative hidden w-5/12 overflow-hidden lg:flex lg:flex-col bg-gradient-to-b from-[#102A43] via-[#0E2440] to-[#0C1E36]">
      {/* Background glows */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-20 top-0 h-72 w-72 rounded-full bg-[#16B8A6]/20 blur-3xl" />
        <div className="absolute right-0 top-1/3 h-80 w-60 rounded-full bg-[#1769AA]/25 blur-3xl" />
        <div className="absolute bottom-0 left-1/4 h-56 w-56 rounded-full bg-[#16B8A6]/15 blur-3xl" />
      </div>
      {/* Subtle grid overlay */}
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.4) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.4) 1px,transparent 1px)", backgroundSize: "44px 44px" }} />
      {/* Right edge separator */}
      <div aria-hidden className="absolute right-0 top-0 h-full w-px bg-gradient-to-b from-transparent via-white/8 to-transparent" />

      <div className="relative z-10 flex flex-1 flex-col px-9 py-9">
        {/* Brand */}
        <FI delay={0}>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#16B8A6] to-[#0E8276] shadow-lg shadow-[#16B8A6]/30">
              <HeartPulse className="h-5.5 w-5.5 h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-[17px] font-bold tracking-tight text-white">Medicure AI</p>
              <p className="text-[11px] font-medium text-white/45">Healthcare, intelligently</p>
            </div>
          </div>
        </FI>

        {/* Main heading */}
        <FI delay={0.1} className="mt-7">
          <h2 className="text-[1.65rem] font-extrabold leading-tight tracking-tight text-white">
            Your Health Deserves{" "}
            <span className="bg-gradient-to-r from-[#16B8A6] to-[#1769AA] bg-clip-text text-transparent">
              Smarter Care.
            </span>
          </h2>
          <p className="mt-3 text-[13px] leading-relaxed text-white/55">
            Connect with trusted healthcare professionals and manage your medical journey through
            intelligent, secure, and connected healthcare technology.
          </p>
        </FI>

        {/* Doctor portrait with floating cards */}
        <FI delay={0.18} className="relative mt-7 flex flex-1 items-end">
          {!imgFailed ? (
            <div className="relative w-full">
              {/* Soft glow behind the physician */}
              <div aria-hidden className="absolute left-1/2 top-1/2 h-[65%] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(22,184,166,0.28),rgba(23,105,170,0.15)_55%,transparent_75%)]" />
              <motion.img
                key={DOCTOR_SRCS[imgStep]}
                src={DOCTOR_SRCS[imgStep]}
                alt="Professional physician — Medicure AI healthcare team"
                loading="eager"
                draggable={false}
                onError={() => setImgStep(s => s + 1)}
                className="relative mx-auto block w-full max-w-[280px] select-none object-contain object-bottom drop-shadow-[0_24px_40px_rgba(0,0,0,0.5)]"
                style={{
                  maskImage: "linear-gradient(to bottom, black 0%, black 70%, rgba(0,0,0,0.6) 86%, transparent 100%)",
                  WebkitMaskImage: "linear-gradient(to bottom, black 0%, black 70%, rgba(0,0,0,0.6) 86%, transparent 100%)",
                }}
                animate={reduced ? {} : { y: [0, -8, 0] }}
                transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
              />

              {/* Floating healthcare cards */}
              <FloatingCard
                delay={0.4} pos="absolute -top-2 -right-3"
                icon={Sparkles} iconColor="text-[#16B8A6]" iconBg="bg-[#16B8A6]/15"
                title="AI Health Analysis" sub="Summary ready for review"
                reduced={reduced}
              />
              <FloatingCard
                delay={0.55} pos="absolute top-28 -left-5"
                icon={Shield} iconColor="text-[#1769AA]" iconBg="bg-[#1769AA]/15"
                title="Secure Records" sub="Protected access only"
                reduced={reduced}
              />
              <FloatingCard
                delay={0.7} pos="absolute bottom-20 -right-3"
                icon={BadgeCheck} iconColor="text-[#16B8A6]" iconBg="bg-[#16B8A6]/15"
                title="Appointment" sub="Upcoming consultation"
                reduced={reduced}
              />
            </div>
          ) : (
            <div className="mx-auto flex h-40 w-40 items-center justify-center rounded-full bg-white/10">
              <HeartPulse className="h-16 w-16 text-[#16B8A6]" />
            </div>
          )}
        </FI>

        {/* Trust badges */}
        <FI delay={0.3} className="mt-5">
          <div className="grid grid-cols-2 gap-2">
            {TRUST_BADGES.map((b) => (
              <div key={b.label} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 backdrop-blur-sm">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#16B8A6]/20">
                  <b.icon className="h-3.5 w-3.5 text-[#16B8A6]" />
                </div>
                <p className="text-[11px] font-medium leading-tight text-white/75">{b.label}</p>
              </div>
            ))}
          </div>
        </FI>
      </div>
    </aside>
  );
}

function FloatingCard({
  delay, pos, icon: Icon, iconColor, iconBg, title, sub, reduced,
}: {
  delay: number; pos: string; icon: React.ElementType;
  iconColor: string; iconBg: string; title: string; sub: string; reduced: boolean | null;
}) {
  const inner = (
    <div className={`flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 shadow-lg backdrop-blur-md ${pos}`}>
      <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${iconBg}`}>
        <Icon className={`h-3.5 w-3.5 ${iconColor}`} />
      </div>
      <div>
        <p className="text-[11px] font-semibold text-white">{title}</p>
        <p className="text-[10px] text-white/55">{sub}</p>
      </div>
    </div>
  );
  if (reduced) return inner;
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1, y: [0, -6, 0] }}
      transition={{
        opacity: { delay, duration: 0.4 },
        scale: { delay, duration: 0.4 },
        y: { delay, duration: 5 + delay, repeat: Infinity, ease: "easeInOut" },
      }}
      className={pos}
    >
      {inner}
    </motion.div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Main Register page — only the shell changed, all logic preserved
// ─────────────────────────────────────────────────────────────────────────────

export default function Register() {
  const { googleSignIn } = useAuth();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [selectedRole, setSelectedRole] = useState<AnyRole | null>(null);

  const handleGoogleSignIn = async () => {
    try {
      const user = await googleSignIn();
      toast.success(`Welcome, ${user.name.split(" ")[0]}!`);
      navigate(roleDashboardPath(user.role), { replace: true });
    } catch (e) {
      toast.error(firebaseErrorMessage(e));
    }
  };

  const selectedOption = ROLE_OPTIONS.find((o) => o.role === selectedRole);

  return (
    <div className="flex min-h-screen bg-[#F5F9FC]">
      {/* ── Left promotional panel ──────────────────────────────────────── */}
      <RegisterLeftPanel />

      {/* ── Right registration panel ───────────────────────────────────── */}
      <main className="flex flex-1 flex-col justify-center overflow-y-auto px-5 py-10 sm:px-8 lg:px-12">
        {/* Mobile logo */}
        <div className="mb-5 flex items-center gap-2.5 lg:hidden">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#1769AA] to-[#102A43] text-white shadow">
            <HeartPulse className="h-4 w-4" />
          </div>
          <span className="text-base font-bold tracking-tight text-[#102A43]">Medicure AI</span>
        </div>

        <div className="mx-auto w-full max-w-[26rem]">
          <AnimatePresence mode="wait">
            {!selectedRole ? (
              /* ── STEP 1: role picker ──────────────────────────────── */
              <motion.div
                key="picker"
                initial={reduced ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3 }}
              >
                <div className="mb-6">
                  <h2 className="text-2xl font-extrabold tracking-tight text-[#102A43]">Create Your Account</h2>
                  <p className="mt-1 text-sm text-[#64748B]">
                    Choose your role to join the Medicure AI healthcare network.
                  </p>
                </div>

                <GoogleSignInButton onClick={handleGoogleSignIn} loading={false} disabled={false} />

                <div className="relative my-4">
                  <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-[#D9E6F2]" /></div>
                  <div className="relative flex justify-center">
                    <span className="bg-[#F5F9FC] px-3 text-xs text-[#64748B]">select your role to register</span>
                  </div>
                </div>

                <div className="space-y-2">
                  {ROLE_OPTIONS.map((option) => (
                    <motion.button
                      key={option.role}
                      type="button"
                      onClick={() => setSelectedRole(option.role)}
                      whileHover={reduced ? undefined : { x: 3 }}
                      whileTap={reduced ? undefined : { scale: 0.98 }}
                      className={[
                        "flex w-full items-center gap-3.5 rounded-xl border p-3.5 text-left transition-all",
                        option.selfReg
                          ? "border-[#D9E6F2] bg-white hover:border-[#1769AA]/40 hover:bg-[#EAF3FA]/40 hover:shadow-sm"
                          : "border-dashed border-[#D9E6F2]/70 bg-white/50 opacity-75 hover:border-[#D9E6F2] hover:opacity-85",
                      ].join(" ")}
                    >
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${option.color}`}>
                        <option.Icon className={`h-5 w-5 ${option.textColor}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-[#142D4E]">{option.label}</p>
                          {!option.selfReg && (
                            <span className="rounded-full border border-[#D9E6F2] bg-[#F5F9FC] px-1.5 py-0.5 text-[10px] font-medium text-[#64748B]">
                              via Hospital Admin
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-[#64748B]">{option.description}</p>
                      </div>
                      {option.selfReg
                        ? <ArrowRight className="h-4 w-4 shrink-0 text-[#1769AA]/50" />
                        : <Info className="h-4 w-4 shrink-0 text-[#64748B]/40" />}
                    </motion.button>
                  ))}
                </div>

                <p className="mt-6 text-center text-sm text-[#64748B]">
                  Already have an account?{" "}
                  <Link to="/login" className="font-semibold text-[#1769AA] hover:underline">Sign in</Link>
                </p>
              </motion.div>
            ) : (
              /* ── STEP 2: role-specific form ───────────────────────── */
              <motion.div
                key={`form-${selectedRole}`}
                initial={reduced ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3 }}
              >
                {/* Selected-role header badge */}
                <div className="mb-5 flex items-center gap-3">
                  {selectedOption && (
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${selectedOption.color}`}>
                      <selectedOption.Icon className={`h-5 w-5 ${selectedOption.textColor}`} />
                    </div>
                  )}
                  <div>
                    <h2 className="text-2xl font-extrabold tracking-tight text-[#102A43]">
                      {selectedOption?.selfReg ? `${selectedOption.label} Registration` : selectedOption?.label}
                    </h2>
                    <p className="text-xs text-[#64748B]">{selectedOption?.description}</p>
                  </div>
                </div>

                {selectedRole === "patient"        && <PatientForm       onDone={() => setSelectedRole(null)} googleSignIn={handleGoogleSignIn} />}
                {selectedRole === "caregiver"      && <CaregiverForm     onDone={() => setSelectedRole(null)} />}
                {selectedRole === "hospital_admin" && <HospitalAdminForm onDone={() => setSelectedRole(null)} />}
                {(selectedRole === "doctor" || selectedRole === "nurse" ||
                  selectedRole === "laboratory_staff" || selectedRole === "pharmacist") &&
                  <StaffInfoCard role={selectedRole as InfoRole} onDone={() => setSelectedRole(null)} />
                }

                <p className="mt-5 text-center text-sm text-[#64748B]">
                  Already have an account?{" "}
                  <Link to="/login" className="font-semibold text-[#1769AA] hover:underline">Sign in</Link>
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
