import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowRight, Check, Eye, EyeOff, Heart,
  Lock, Mail, Phone, Shield, User
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useAuth, roleDashboardPath } from "@/context/AuthContext";
import { apiErrorMessage } from "@/services/api";
import type { Role } from "@/types";

const schema = z
  .object({
    name: z.string().min(2, "Name is required"),
    email: z.string().email("Enter a valid email"),
    phone: z.string().min(7, "Enter a valid phone number"),
    role: z.enum(["patient", "caregiver", "hospital_admin"]),
    // Hospital admin fields
    hospitalName: z.string().min(2, "Hospital name is required").optional(),
    hospitalRegNumber: z.string().min(2, "Registration number is required").optional(),
    password: z.string().min(6, "At least 6 characters"),
    confirm: z.string(),
    consent: z.literal(true, { errorMap: () => ({ message: "You must agree to continue" }) }),
  })
  .refine(d => d.password === d.confirm, { message: "Passwords do not match", path: ["confirm"] })
  .refine(
    d => d.role !== "hospital_admin" || !!d.hospitalName,
    { message: "Hospital name is required", path: ["hospitalName"] }
  )
  .refine(
    d => d.role !== "hospital_admin" || !!d.hospitalRegNumber,
    { message: "Registration number is required", path: ["hospitalRegNumber"] }
  );
type FormData = z.infer<typeof schema>;

const ROLE_OPTIONS: { value: Role; label: string; desc: string }[] = [
  { value: "patient",        label: "Patient",        desc: "Book appointments, manage records" },
  { value: "caregiver",      label: "Caregiver",      desc: "Assist an authorised patient" },
  { value: "hospital_admin", label: "Hospital Admin", desc: "Request a hospital workspace" },
];

const PERKS = [
  "Consent-first data access",
  "AI-assisted health summaries",
  "Multilingual support (EN, HI, OR, TE)",
  "Real-time notifications",
  "Full audit trail",
];

export default function Register() {
  const navigate = useNavigate();
  const { register: registerFn } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [role, setRole] = useState<"patient" | "caregiver" | "hospital_admin">("patient");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { role: "patient" },
  });

  const onSubmit = async (data: FormData) => {
    setSubmitting(true);
    try {
      const user = await registerFn({
        name: data.name,
        email: data.email,
        password: data.password,
        role: data.role,
        phone: data.phone,
        ...(data.role === "hospital_admin" && {
          hospitalName: data.hospitalName,
          hospitalRegNumber: data.hospitalRegNumber,
        }),
      });
      toast.success(`Account created! Welcome, ${user.name.split(" ")[0]}.`);
      navigate(roleDashboardPath(user.role));
    } catch (e) {
      toast.error(apiErrorMessage(e, "Registration failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* ── Left brand panel ───────────────────────────────────────────── */}
      <div className="relative hidden w-5/12 overflow-hidden lg:flex lg:flex-col lg:justify-between bg-[#0A1628] p-12">
        <div className="absolute inset-0 opacity-25"
          style={{ backgroundImage: "radial-gradient(circle at 30% 60%, #0D9488 0%, transparent 55%), radial-gradient(circle at 70% 10%, #0F2747 0%, transparent 60%)" }}
        />
        <div className="absolute right-0 top-0 h-full w-px bg-gradient-to-b from-transparent via-white/5 to-transparent" />

        {/* Logo */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal to-secondary shadow-lg shadow-secondary/30">
            <Heart className="h-6 w-6 text-white" fill="white" />
          </div>
          <div>
            <div className="text-xl font-bold text-white tracking-tight">Medicure AI</div>
            <div className="text-[11px] font-medium text-white/40 tracking-widest uppercase">Healthcare Platform</div>
          </div>
        </div>

        {/* Perk list */}
        <div className="relative z-10 space-y-6">
          <div>
            <h2 className="text-3xl font-bold text-white leading-tight">
              Join a consent-first<br />healthcare network.
            </h2>
            <p className="mt-3 text-sm text-white/55 leading-relaxed">
              Patients authorise who sees their records and for how long. Doctors review every AI output. Staff accounts are added by your hospital admin.
            </p>
          </div>
          <ul className="space-y-3">
            {PERKS.map(perk => (
              <li key={perk} className="flex items-center gap-3 text-sm text-white/75">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary/20 ring-1 ring-secondary/40">
                  <Check className="h-3 w-3 text-secondary" />
                </div>
                {perk}
              </li>
            ))}
          </ul>
        </div>

        {/* Bottom card */}
        <div className="relative z-10 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm">
          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-5 w-5 shrink-0 text-secondary" />
            <div>
              <p className="text-sm font-semibold text-white">Your data, your control</p>
              <p className="mt-0.5 text-xs text-white/50">
                We follow consent-first principles. Revoking access stops sharing immediately. No data is shared without your explicit approval.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Right form panel ───────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col justify-center overflow-y-auto bg-background px-6 py-10 sm:px-10 lg:px-16">
        {/* Mobile logo */}
        <div className="mb-6 flex items-center gap-3 lg:hidden">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary shadow-md">
            <Heart className="h-5 w-5 text-white" fill="white" />
          </div>
          <span className="text-lg font-bold tracking-tight">Medicure AI</span>
        </div>

        <div className="mx-auto w-full max-w-sm">
          <div className="mb-7 space-y-1">
            <h2 className="text-3xl font-bold tracking-tight">Create your account</h2>
            <p className="text-sm text-muted-foreground">Patients and caregivers can self-register.</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {/* Full name */}
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-sm font-semibold">Full name</Label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="name" placeholder="Manas Mohanty" className="h-11 pl-10" {...register("name")} />
              </div>
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-sm font-semibold">Email address</Label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="email" type="email" placeholder="you@email.in" className="h-11 pl-10" {...register("email")} />
              </div>
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>

            {/* Phone + Role row */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="phone" className="text-sm font-semibold">Phone</Label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input id="phone" placeholder="+91…" className="h-11 pl-10" {...register("phone")} />
                </div>
                {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">Role</Label>
                <Select
                  value={role}
                  onValueChange={v => {
                    setRole(v as typeof role);
                    setValue("role", v as FormData["role"], { shouldValidate: true });
                  }}
                >
                  <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ROLE_OPTIONS.map(o => (
                      <SelectItem key={o.value} value={o.value}>
                        <span className="font-medium">{o.label}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Role description */}
            <p className="rounded-xl border border-border bg-muted/30 px-3.5 py-2.5 text-xs text-muted-foreground">
              {ROLE_OPTIONS.find(r => r.value === role)?.desc}
            </p>

            {/* Hospital fields — only shown for hospital_admin */}
            {role === "hospital_admin" && (
              <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Hospital details
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="hospitalName" className="text-sm font-semibold">Hospital name</Label>
                  <Input
                    id="hospitalName"
                    placeholder="e.g. Apollo Hospital Bhubaneswar"
                    className="h-11"
                    {...register("hospitalName")}
                  />
                  {errors.hospitalName && (
                    <p className="text-xs text-destructive">{errors.hospitalName.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="hospitalRegNumber" className="text-sm font-semibold">Registration number</Label>
                  <Input
                    id="hospitalRegNumber"
                    placeholder="e.g. HOSP-OD-2024-001"
                    className="h-11"
                    {...register("hospitalRegNumber")}
                  />
                  {errors.hospitalRegNumber && (
                    <p className="text-xs text-destructive">{errors.hospitalRegNumber.message}</p>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Your hospital will be created with <strong>pending</strong> status. A super admin
                  approves it before staff can be added.
                </p>
              </div>
            )}

            {/* Password */}
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-sm font-semibold">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Min. 6 characters"
                  className="h-11 pl-10 pr-11"
                  {...register("password")}
                />
                <button type="button" className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowPassword(v => !v)}>
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
            </div>

            {/* Confirm password */}
            <div className="space-y-1.5">
              <Label htmlFor="confirm" className="text-sm font-semibold">Confirm password</Label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="confirm"
                  type={showConfirm ? "text" : "password"}
                  placeholder="Repeat password"
                  className="h-11 pl-10 pr-11"
                  {...register("confirm")}
                />
                <button type="button" className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowConfirm(v => !v)}>
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.confirm && <p className="text-xs text-destructive">{errors.confirm.message}</p>}
            </div>

            {/* Consent */}
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-muted/20 px-4 py-3 transition-colors hover:bg-muted/40">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-input accent-primary cursor-pointer"
                {...register("consent")}
              />
              <span className="text-xs text-muted-foreground leading-relaxed">
                I agree to Medicure AI's consent-first data policy. I understand this is a demo build with fictional data and no real medical information is stored.
              </span>
            </label>
            {errors.consent && <p className="text-xs text-destructive">{errors.consent.message}</p>}

            {/* Submit */}
            <Button
              type="submit"
              className="h-12 w-full font-semibold shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all"
              disabled={submitting}
            >
              {submitting ? (
                <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Creating account…</>
              ) : (
                <>Create account <ArrowRight className="h-4 w-4" /></>
              )}
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link to="/login" className="font-semibold text-primary hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
