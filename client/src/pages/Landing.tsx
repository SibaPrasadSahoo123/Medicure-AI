import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BadgeCheck,
  Building2,
  FileText,
  HeartHandshake,
  HeartPulse,
  Lock,
  Mic,
  ScanText,
  ShieldCheck,
  Stethoscope,
  Users,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const FEATURES = [
  {
    icon: CalendarDays,
    title: "Appointment Management",
    desc: "Patients book, doctors manage queues, and admins oversee the full schedule across departments.",
  },
  {
    icon: ShieldCheck,
    title: "Consent-First Access",
    desc: "Every medical record access is gated by explicit patient consent with purpose and expiry.",
  },
  {
    icon: HeartHandshake,
    title: "AI Health Assistant",
    desc: "OCR, voice-to-text in Odia, Hindi, English and Telugu, and draft summaries — clearly labelled and human-reviewed.",
  },
  {
    icon: Stethoscope,
    title: "Doctor Workspace",
    desc: "Consultations, prescriptions, and lab orders with review-and-approve workflows built in.",
  },
  {
    icon: FlaskConical,
    title: "Laboratory & Pharmacy",
    desc: "Authorised test orders, verified results upload, medicine dispensing and billing.",
  },
  {
    icon: Lock,
    title: "Enterprise Security",
    desc: "JWT, RBAC, tenant isolation, audit logs, rate limiting and secure headers throughout.",
  },
];

const ROLES = [
  { icon: ShieldCheck, name: "Super Admin", desc: "Approves hospitals, manages platform." },
  { icon: Building2, name: "Hospital Admin", desc: "Staff, departments, schedules, analytics." },
  { icon: Stethoscope, name: "Doctor", desc: "Consultations, prescriptions, lab orders." },
  { icon: HeartPulse, name: "Nurse", desc: "Ward care, vitals, medication rounds." },
  { icon: Users, name: "Patient", desc: "Book, upload, approve AI summaries, consent." },
  { icon: ScanText, name: "Lab Staff", desc: "Test orders, verified results upload." },
  { icon: BadgeCheck, name: "Pharmacist", desc: "Dispense medicines, generate bills." },
  { icon: HeartHandshake, name: "Caregiver", desc: "Limited access, care updates, reminders." },
];

const AI_STEPS = [
  { icon: FileText, title: "Upload", desc: "Reports, prescriptions and health readings." },
  { icon: Mic, title: "Voice / Text", desc: "Describe concerns in your language." },
  { icon: ScanText, title: "OCR & Transcribe", desc: "Extract text from images and audio." },
  { icon: HeartHandshake, title: "Draft Summary", desc: "AI prepares a labelled draft for review." },
  { icon: BadgeCheck, title: "Doctor Approves", desc: "A human doctor makes clinical decisions." },
];

import { CalendarDays, CalendarClock, FlaskConical } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-primary/5 via-background to-background" />
        <div className="absolute -right-24 top-10 -z-10 h-72 w-72 rounded-full bg-secondary/20 blur-3xl" />
        <div className="container grid items-center gap-10 py-16 lg:grid-cols-2 lg:py-24">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-secondary" />
              AI-powered · Consent-first · Multi-hospital
            </div>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Healthcare that keeps{" "}
              <span className="text-primary">patients in control</span> of their
              data.
            </h1>
            <p className="max-w-xl text-lg text-muted-foreground">
              Medicure AI connects hospitals, doctors, labs, pharmacies and
              caregivers — with AI-assisted summaries that are always reviewed by
              a human doctor, never automatic.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg" asChild>
                <Link to="/register">
                  Get started <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/login">Sign in</Link>
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-6 pt-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5"><Lock className="h-4 w-4 text-secondary" /> HIPAA-style consent</span>
              <span className="flex items-center gap-1.5"><Activity className="h-4 w-4 text-secondary" /> Real-time notifications</span>
            </div>
          </div>

          <div className="relative">
            <Card className="overflow-hidden p-0 shadow-card-hover">
              <div className="flex items-center justify-between border-b border-border bg-primary px-5 py-4">
                <div className="flex items-center gap-2 text-white">
                  <HeartPulse className="h-5 w-5" />
                  <span className="font-semibold">Patient Dashboard</span>
                </div>
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs text-white">Demo</span>
              </div>
              <div className="grid grid-cols-2 gap-3 p-5">
                {[
                  { l: "Appointments", v: "2" },
                  { l: "Records", v: "17" },
                  { l: "Active Consents", v: "3" },
                  { l: "Pending Bills", v: "₹2,400" },
                ].map((s) => (
                  <div key={s.l} className="rounded-xl border border-border bg-muted/30 p-4">
                    <p className="text-xs text-muted-foreground">{s.l}</p>
                    <p className="text-2xl font-bold text-foreground">{s.v}</p>
                  </div>
                ))}
                <div className="col-span-2 rounded-xl border border-border p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-semibold text-muted-foreground">Weekly Appointments</p>
                    <BadgeCheck className="h-4 w-4 text-secondary" />
                  </div>
                  <div className="flex h-24 items-end gap-2">
                    {[42, 55, 48, 61, 73, 68, 38].map((h, i) => (
                      <div
                        key={i}
                        className="flex-1 rounded-t bg-gradient-to-t from-primary/40 to-secondary"
                        style={{ height: `${h}%` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </Card>
            <div className="absolute -bottom-4 -left-4 hidden rounded-xl border border-border bg-card p-3 shadow-card sm:block">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-secondary/10 p-1.5 text-secondary">
                  <HeartHandshake className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold">AI summary ready</p>
                  <p className="text-[11px] text-muted-foreground">Awaiting patient approval</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="container py-16">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-secondary">Features</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">Everything a modern hospital needs</h2>
          <p className="mt-3 text-muted-foreground">From appointments to audit logs, in one secure platform.</p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <Card key={f.title} className="p-6 transition-shadow hover:shadow-card-hover">
                <div className="mb-4 inline-flex rounded-xl bg-primary/10 p-2.5 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{f.desc}</p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="bg-muted/30 py-16">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-secondary">Roles</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">Eight specialised dashboards</h2>
            <p className="mt-3 text-muted-foreground">Each role gets its own workspace with the right permissions.</p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ROLES.map((r) => {
              const Icon = r.icon;
              return (
                <Card key={r.name} className="p-5 transition-shadow hover:shadow-card-hover">
                  <div className="mb-3 inline-flex rounded-lg bg-secondary/10 p-2 text-secondary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-semibold">{r.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{r.desc}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* AI */}
      <section id="ai" className="container py-16">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-secondary">AI Assistant</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">AI that assists — never decides</h2>
          <p className="mt-3 text-muted-foreground">
            Multilingual OCR and transcription power a draft summary. A patient
            corrects it, a doctor approves it.
          </p>
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {AI_STEPS.map((s, i) => {
            const Icon = s.icon;
            return (
              <div key={s.title} className="relative">
                <Card className="h-full p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="inline-flex rounded-lg bg-primary/10 p-2 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-bold text-muted-foreground">{i + 1}</span>
                  </div>
                  <h3 className="text-sm font-semibold">{s.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{s.desc}</p>
                </Card>
              </div>
            );
          })}
        </div>
      </section>

      {/* Security */}
      <section id="security" className="bg-primary py-16 text-white">
        <div className="container grid items-center gap-10 lg:grid-cols-2">
          <div className="space-y-5">
            <p className="text-sm font-semibold uppercase tracking-wider text-white/60">Security</p>
            <h2 className="text-3xl font-bold tracking-tight">Consent-first by design</h2>
            <p className="text-white/70">
              Sensitive medical information is accessed only with explicit
              authorisation. Every access is logged, consent can expire or be
              revoked instantly, and caregiver access stops automatically.
            </p>
            <Button size="lg" variant="secondary" asChild>
              <Link to="/register">Start your hospital <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: ShieldCheck, t: "RBAC + Tenant isolation" },
              { icon: Lock, t: "JWT + bcrypt auth" },
              { icon: ScanText, t: "Audit every access" },
              { icon: CalendarClock, t: "Consent expiry & revoke" },
            ].map((c) => {
              const Icon = c.icon;
              return (
                <div key={c.t} className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <Icon className="mb-2 h-5 w-5 text-secondary" />
                  <p className="text-sm font-medium">{c.t}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
