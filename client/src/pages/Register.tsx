/**
 * Register.tsx — multi-step, role-aware registration page.
 *
 * Step 1: Pick a registrable role (Patient, Caregiver, Hospital Admin).
 * Step 2: Fill role-specific fields.
 *
 * Doctor / Nurse / Lab / Pharmacist accounts are provisioned by a
 * Hospital Admin — the UI shows an informational card for those roles
 * and redirects them to login.
 *
 * Super Admin accounts are never self-registered.
 */
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft, ArrowRight, Check, Eye, EyeOff, Heart,
  Lock, Mail, Phone, Shield, User, Building2, Baby,
  UserCircle, Stethoscope, Users, FlaskConical, Pill, Info,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, roleDashboardPath, firebaseErrorMessage } from "@/context/AuthContext";

// ── Registrable roles ────────────────────────────────────────────────────────

type SelfRegRole = "patient" | "caregiver" | "hospital_admin";
type InfoRole    = "doctor" | "nurse" | "laboratory_staff" | "pharmacist";
type AnyRole     = SelfRegRole | InfoRole;

interface RoleOption {
  role: AnyRole;
  label: string;
  description: string;
  Icon: React.ElementType;
  color: string;
  borderColor: string;
  textColor: string;
  selfReg: boolean;   // can self-register
}

const ROLE_OPTIONS: RoleOption[] = [
  {
    role: "patient", label: "Patient",
    description: "Book appointments and manage health records",
    Icon: UserCircle, color: "bg-blue-500/15", borderColor: "border-blue-500",
    textColor: "text-blue-600", selfReg: true,
  },
  {
    role: "caregiver", label: "Caregiver",
    description: "Assist an authorised patient with their care",
    Icon: Baby, color: "bg-purple-500/15", borderColor: "border-purple-500",
    textColor: "text-purple-600", selfReg: true,
  },
  {
    role: "hospital_admin", label: "Hospital Admin",
    description: "Register your hospital and manage staff",
    Icon: Building2, color: "bg-orange-500/15", borderColor: "border-orange-500",
    textColor: "text-orange-600", selfReg: true,
  },
  {
    role: "doctor", label: "Doctor",
    description: "Account created by your Hospital Admin",
    Icon: Stethoscope, color: "bg-teal-500/15", borderColor: "border-teal-500",
    textColor: "text-teal-600", selfReg: false,
  },
  {
    role: "nurse", label: "Nurse",
    description: "Account created by your Hospital Admin",
    Icon: Users, color: "bg-pink-500/15", borderColor: "border-pink-500",
    textColor: "text-pink-600", selfReg: false,
  },
  {
    role: "laboratory_staff", label: "Lab Staff",
    description: "Account created by your Hospital Admin",
    Icon: FlaskConical, color: "bg-cyan-500/15", borderColor: "border-cyan-500",
    textColor: "text-cyan-600", selfReg: false,
  },
  {
    role: "pharmacist", label: "Pharmacist",
    description: "Account created by your Hospital Admin",
    Icon: Pill, color: "bg-green-500/15", borderColor: "border-green-500",
    textColor: "text-green-600", selfReg: false,
  },
];

// ── Zod schemas ──────────────────────────────────────────────────────────────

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

// ── Password-strength indicator ──────────────────────────────────────────────

function PasswordStrength({ password }: { password: string }) {
  const checks = [
    { label: "8+ characters",           pass: password.length >= 8 },
    { label: "Uppercase letter",         pass: /[A-Z]/.test(password) },
    { label: "Lowercase letter",         pass: /[a-z]/.test(password) },
    { label: "Number",                   pass: /\d/.test(password) },
  ];
  const score = checks.filter((c) => c.pass).length;
  const bar   = ["bg-destructive", "bg-orange-400", "bg-yellow-400", "bg-teal-400", "bg-green-500"][score];

  if (!password) return null;
  return (
    <div className="mt-1.5 space-y-1.5">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className={`h-1 flex-1 rounded-full transition-colors ${i <= score ? bar : "bg-muted"}`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
        {checks.map((c) => (
          <span
            key={c.label}
            className={`flex items-center gap-1 text-[10px] ${c.pass ? "text-green-600" : "text-muted-foreground"}`}
          >
            <Check className={`h-2.5 w-2.5 ${c.pass ? "opacity-100" : "opacity-30"}`} />
            {c.label}
          </span>
        ))}
      </div>
    </div>
  );
}

// ── Shared base fields component ─────────────────────────────────────────────

interface BaseFieldsProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  reg: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  errors: any;
  watchPassword: string;
  showPassword: boolean;
  setShowPassword: (v: boolean | ((p: boolean) => boolean)) => void;
  showConfirm: boolean;
  setShowConfirm: (v: boolean | ((p: boolean) => boolean)) => void;
  disabled: boolean;
}

function BaseFields({
  reg, errors, watchPassword,
  showPassword, setShowPassword,
  showConfirm, setShowConfirm,
  disabled,
}: BaseFieldsProps) {
  return (
    <>
      {/* Full name */}
      <div className="space-y-1.5">
        <Label htmlFor="name" className="text-sm font-semibold">Full name</Label>
        <div className="relative">
          <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="name" placeholder="Riya Sharma" className="h-11 pl-10" disabled={disabled} {...reg("name")} />
        </div>
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>

      {/* Email */}
      <div className="space-y-1.5">
        <Label htmlFor="email" className="text-sm font-semibold">Email address</Label>
        <div className="relative">
          <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="email" type="email" placeholder="you@example.com" className="h-11 pl-10" disabled={disabled} {...reg("email")} />
        </div>
        {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
      </div>

      {/* Phone */}
      <div className="space-y-1.5">
        <Label htmlFor="phone" className="text-sm font-semibold">Phone number</Label>
        <div className="relative">
          <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input id="phone" placeholder="+91 98765 43210" className="h-11 pl-10" disabled={disabled} {...reg("phone")} />
        </div>
        {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
      </div>

      {/* Password */}
      <div className="space-y-1.5">
        <Label htmlFor="password" className="text-sm font-semibold">Password</Label>
        <div className="relative">
          <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="password" type={showPassword ? "text" : "password"}
            placeholder="Min. 8 characters" className="h-11 pl-10 pr-11"
            disabled={disabled} {...reg("password")}
          />
          <button type="button" tabIndex={-1}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            onClick={() => setShowPassword((v) => !v)}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <PasswordStrength password={watchPassword} />
        {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
      </div>

      {/* Confirm password */}
      <div className="space-y-1.5">
        <Label htmlFor="confirm" className="text-sm font-semibold">Confirm password</Label>
        <div className="relative">
          <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="confirm" type={showConfirm ? "text" : "password"}
            placeholder="Repeat your password" className="h-11 pl-10 pr-11"
            disabled={disabled} {...reg("confirm")}
          />
          <button type="button" tabIndex={-1}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            onClick={() => setShowConfirm((v) => !v)}
          >
            {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.confirm && <p className="text-xs text-destructive">{errors.confirm.message}</p>}
      </div>
    </>
  );
}

// ── Role-specific forms ───────────────────────────────────────────────────────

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
      <Button type="button" variant="outline" className="h-11 w-full gap-2 font-medium"
        onClick={handleGoogle} disabled={anyLoading}>
        {googleLoading
          ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
          : <GoogleIcon className="h-4 w-4" />}
        Continue with Google
      </Button>

      <div className="relative my-1">
        <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border" /></div>
        <div className="relative flex justify-center">
          <span className="bg-background px-3 text-xs text-muted-foreground">or register with email</span>
        </div>
      </div>

      <input type="hidden" {...register("role")} />
      <BaseFields
        reg={register} errors={errors} watchPassword={watch("password") || ""}
        showPassword={showPw} setShowPassword={setShowPw}
        showConfirm={showCf} setShowConfirm={setShowCf}
        disabled={anyLoading}
      />

      <ConsentField reg={register} error={errors.consent?.message} disabled={anyLoading} />

      <Button type="submit" className="h-11 w-full font-semibold shadow-md shadow-primary/20" disabled={anyLoading}>
        {submitting
          ? <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Creating account…</>
          : <>Create Patient Account <ArrowRight className="h-4 w-4" /></>}
      </Button>

      <button type="button" onClick={onDone}
        className="mt-1 flex w-full items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Change role
      </button>
    </form>
  );
}

function CaregiverForm({ onDone }: { onDone: () => void }) {
  const { register: registerFn } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [showPw, setShowPw]         = useState(false);
  const [showCf, setShowCf]         = useState(false);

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
      <BaseFields
        reg={register} errors={errors} watchPassword={watch("password") || ""}
        showPassword={showPw} setShowPassword={setShowPw}
        showConfirm={showCf} setShowConfirm={setShowCf}
        disabled={submitting}
      />

      {/* Relation */}
      <div className="space-y-1.5">
        <Label htmlFor="relation" className="text-sm font-semibold">Relationship to patient</Label>
        <Input id="relation" placeholder="e.g. Spouse, Parent, Sibling" className="h-11" disabled={submitting} {...register("relation")} />
        {errors.relation && <p className="text-xs text-destructive">{errors.relation.message}</p>}
      </div>

      <div className="rounded-xl border border-border bg-muted/20 px-4 py-3 text-xs text-muted-foreground">
        <Info className="mb-1 inline h-3.5 w-3.5" /> After registration, the patient you care for
        must grant you access from their dashboard.
      </div>

      <ConsentField reg={register} error={errors.consent?.message} disabled={submitting} />

      <Button type="submit" className="h-11 w-full font-semibold shadow-md shadow-primary/20" disabled={submitting}>
        {submitting
          ? <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Creating account…</>
          : <>Create Caregiver Account <ArrowRight className="h-4 w-4" /></>}
      </Button>

      <button type="button" onClick={onDone}
        className="mt-1 flex w-full items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Change role
      </button>
    </form>
  );
}

function HospitalAdminForm({ onDone }: { onDone: () => void }) {
  const { register: registerFn } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [showPw, setShowPw]         = useState(false);
  const [showCf, setShowCf]         = useState(false);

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
      <BaseFields
        reg={register} errors={errors} watchPassword={watch("password") || ""}
        showPassword={showPw} setShowPassword={setShowPw}
        showConfirm={showCf} setShowConfirm={setShowCf}
        disabled={submitting}
      />

      {/* Hospital info */}
      <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Hospital details
        </p>
        <div className="space-y-1.5">
          <Label htmlFor="hospitalName" className="text-sm font-semibold">Hospital name</Label>
          <Input id="hospitalName" placeholder="e.g. Apollo Hospital Bhubaneswar" className="h-11" disabled={submitting} {...register("hospitalName")} />
          {errors.hospitalName && <p className="text-xs text-destructive">{errors.hospitalName.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="hospitalRegNumber" className="text-sm font-semibold">Registration number</Label>
          <Input id="hospitalRegNumber" placeholder="e.g. HOSP-OD-2024-001" className="h-11" disabled={submitting} {...register("hospitalRegNumber")} />
          {errors.hospitalRegNumber && <p className="text-xs text-destructive">{errors.hospitalRegNumber.message}</p>}
        </div>
        <p className="text-xs text-muted-foreground">
          Hospital status will be <strong>pending</strong> until approved by a Super Admin.
        </p>
      </div>

      <ConsentField reg={register} error={errors.consent?.message} disabled={submitting} />

      <Button type="submit" className="h-11 w-full font-semibold shadow-md shadow-primary/20" disabled={submitting}>
        {submitting
          ? <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Creating account…</>
          : <>Register Hospital Admin <ArrowRight className="h-4 w-4" /></>}
      </Button>

      <button type="button" onClick={onDone}
        className="mt-1 flex w-full items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Change role
      </button>
    </form>
  );
}

// ── Shared consent checkbox ──────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ConsentField({ reg, error, disabled }: { reg: any; error?: string; disabled: boolean }) {
  return (
    <>
      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-muted/20 px-4 py-3 transition-colors hover:bg-muted/40">
        <input type="checkbox" className="mt-0.5 h-4 w-4 cursor-pointer rounded border-input accent-primary" disabled={disabled} {...reg("consent")} />
        <span className="text-xs leading-relaxed text-muted-foreground">
          I agree to Medicure AI's consent-first data policy. I understand this platform stores
          fictional demo data only and no real medical records are held.
        </span>
      </label>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </>
  );
}

// ── Staff info card ──────────────────────────────────────────────────────────

function StaffInfoCard({ role, onDone }: { role: InfoRole; onDone: () => void }) {
  const option = ROLE_OPTIONS.find((o) => o.role === role)!;
  return (
    <div className="rounded-2xl border border-border bg-muted/20 p-6 text-center">
      <div className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl ${option.color}`}>
        <option.Icon className={`h-7 w-7 ${option.textColor}`} />
      </div>
      <h3 className="text-lg font-bold">{option.label} Account</h3>
      <p className="mt-2 text-sm text-muted-foreground">
        {option.label} accounts are provisioned by your Hospital Admin. You cannot
        self-register for this role.
      </p>
      <div className="mt-4 rounded-xl border border-border bg-background p-3 text-left text-xs text-muted-foreground">
        <p className="font-semibold text-foreground">What to do next:</p>
        <ol className="mt-1 list-decimal space-y-1 pl-4">
          <li>Contact your Hospital Admin and ask them to create your account.</li>
          <li>You will receive an email with your credentials.</li>
          <li>Return here and sign in normally.</li>
        </ol>
      </div>
      <div className="mt-5 flex flex-col gap-2">
        <Link to="/login">
          <Button className="w-full font-semibold" variant="default">
            Go to Sign In <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
        <button type="button" onClick={onDone}
          className="flex w-full items-center justify-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to role selection
        </button>
      </div>
    </div>
  );
}

// ── Main Register component ──────────────────────────────────────────────────

export default function Register() {
  const { googleSignIn } = useAuth();
  const navigate = useNavigate();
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

  const PERKS = [
    "Consent-first data access",
    "AI-assisted health summaries",
    "Real-time notifications",
    "Full audit trail",
  ];

  return (
    <div className="flex min-h-screen">
      {/* ── Left brand panel ───────────────────────────────────────────── */}
      <aside className="relative hidden w-5/12 overflow-hidden lg:flex lg:flex-col lg:justify-between bg-[#0A1628] p-12">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 30% 60%, rgba(13,148,136,.3) 0%, transparent 55%)," +
              "radial-gradient(circle at 75% 10%, rgba(15,39,71,.8) 0%, transparent 60%)",
          }}
        />
        <div className="absolute right-0 top-0 h-full w-px bg-gradient-to-b from-transparent via-white/5 to-transparent" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-teal-600 shadow-lg shadow-teal-900/40">
            <Heart className="h-6 w-6 text-white" fill="white" />
          </div>
          <div>
            <p className="text-xl font-bold tracking-tight text-white">Medicure AI</p>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-white/40">Healthcare Platform</p>
          </div>
        </div>

        <div className="relative z-10 space-y-6">
          <div>
            <h2 className="text-3xl font-bold leading-tight text-white">
              Join a consent-first<br />healthcare network.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/55">
              Patients control who sees their records and for how long. Every AI
              summary is reviewed by a qualified doctor before it reaches you.
            </p>
          </div>
          <ul className="space-y-3">
            {PERKS.map((perk) => (
              <li key={perk} className="flex items-center gap-3 text-sm text-white/75">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-500/20 ring-1 ring-teal-500/40">
                  <Check className="h-3 w-3 text-teal-400" />
                </div>
                {perk}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm">
          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-5 w-5 shrink-0 text-teal-400" />
            <div>
              <p className="text-sm font-semibold text-white">Your data, your control</p>
              <p className="mt-0.5 text-xs text-white/50">
                Revoking access stops sharing immediately. No data is shared without your explicit approval.
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* ── Right form panel ───────────────────────────────────────────── */}
      <main className="flex flex-1 flex-col justify-center overflow-y-auto bg-background px-6 py-10 sm:px-10 lg:px-14">
        {/* Mobile logo */}
        <div className="mb-6 flex items-center gap-2.5 lg:hidden">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary shadow">
            <Heart className="h-4 w-4 text-white" fill="white" />
          </div>
          <span className="text-base font-bold tracking-tight">Medicure AI</span>
        </div>

        <div className="mx-auto w-full max-w-sm">
          {!selectedRole ? (
            /* ── STEP 1: role picker ─────────────────────────────────── */
            <>
              <div className="mb-7">
                <h2 className="text-3xl font-bold tracking-tight">Create your account</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Choose your role to get started.
                </p>
              </div>

              {/* Quick Google sign-up */}
              <Button
                type="button" variant="outline"
                className="mb-6 h-11 w-full gap-2 font-medium"
                onClick={handleGoogleSignIn}
              >
                <GoogleIcon className="h-4 w-4" />
                Continue with Google
              </Button>

              <div className="mb-5 space-y-2">
                {ROLE_OPTIONS.map((option) => (
                  <button
                    key={option.role}
                    type="button"
                    onClick={() => setSelectedRole(option.role)}
                    className={[
                      "flex w-full items-center gap-3.5 rounded-xl border p-3.5 text-left transition-all",
                      "hover:border-primary/40 hover:bg-muted/50",
                      option.selfReg
                        ? "border-border bg-background"
                        : "border-dashed border-border/60 bg-muted/20 opacity-80",
                    ].join(" ")}
                  >
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${option.color}`}>
                      <option.Icon className={`h-5 w-5 ${option.textColor}`} />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold">{option.label}</p>
                      <p className="text-xs text-muted-foreground">{option.description}</p>
                    </div>
                    {option.selfReg
                      ? <ArrowRight className="h-4 w-4 text-muted-foreground/50" />
                      : <Info className="h-4 w-4 text-muted-foreground/40" />}
                  </button>
                ))}
              </div>

              <p className="text-center text-sm text-muted-foreground">
                Already have an account?{" "}
                <Link to="/login" className="font-semibold text-primary hover:underline">Sign in</Link>
              </p>
            </>
          ) : (
            /* ── STEP 2: role-specific form ──────────────────────────── */
            <>
              {/* Header with selected role badge */}
              <div className="mb-6">
                <div className="mb-4 flex items-center gap-2.5">
                  {selectedOption && (
                    <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${selectedOption.color}`}>
                      <selectedOption.Icon className={`h-5 w-5 ${selectedOption.textColor}`} />
                    </div>
                  )}
                  <div>
                    <h2 className="text-2xl font-bold tracking-tight">
                      {selectedOption?.selfReg ? `${selectedOption.label} Registration` : selectedOption?.label}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {selectedOption?.description}
                    </p>
                  </div>
                </div>
              </div>

              {selectedRole === "patient"        && <PatientForm       onDone={() => setSelectedRole(null)} googleSignIn={handleGoogleSignIn} />}
              {selectedRole === "caregiver"      && <CaregiverForm     onDone={() => setSelectedRole(null)} />}
              {selectedRole === "hospital_admin" && <HospitalAdminForm onDone={() => setSelectedRole(null)} />}
              {(selectedRole === "doctor" || selectedRole === "nurse" ||
                selectedRole === "laboratory_staff" || selectedRole === "pharmacist") &&
                <StaffInfoCard role={selectedRole as InfoRole} onDone={() => setSelectedRole(null)} />
              }

              <p className="mt-5 text-center text-sm text-muted-foreground">
                Already have an account?{" "}
                <Link to="/login" className="font-semibold text-primary hover:underline">Sign in</Link>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
