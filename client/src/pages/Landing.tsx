import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Activity, ArrowRight, BadgeCheck, Bell, Bot, Building2, CalendarCheck,
  ClipboardList, FileText, FlaskConical, HeartHandshake, HeartPulse, Lock,
  MessageSquare, Mic, ScanText, ShieldCheck, Sparkles, Stethoscope, Users, X, Menu,
} from "lucide-react";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FadeIn, Stagger, StaggerItem } from "@/components/shared/motion";
import { HeroDoctor } from "@/components/landing/HeroDoctor";
import { FloatingCards } from "@/components/landing/FloatingCards";
import { cn } from "@/lib/utils";

// ─────────────────────────────────────────────────────────────────────────
//  Content
// ─────────────────────────────────────────────────────────────────────────

const NAV_LINKS = [
  { id: "home", label: "Home" },
  { id: "features", label: "Features" },
  { id: "how", label: "How It Works" },
  { id: "roles", label: "Roles" },
  { id: "ai", label: "AI Assistant" },
  { id: "security", label: "Security" },
];

const FEATURES = [
  { icon: Sparkles, title: "AI-Powered Symptom Analysis", desc: "Patients describe symptoms by voice or text; a labelled draft summary is prepared for human review." },
  { icon: Users, title: "Smart Patient Management", desc: "Role-aware portals keep every participant focused on exactly the data they are authorised to see." },
  { icon: Lock, title: "Secure Medical Records", desc: "Consent-gated records with purpose, scope and expiry on every access grant." },
  { icon: CalendarCheck, title: "Doctor Appointment Management", desc: "Booking, queues and follow-ups across departments and hospitals." },
  { icon: FileText, title: "Digital Prescriptions", desc: "Prescribe, verify and dispense with an auditable trail from doctor to pharmacy." },
  { icon: FlaskConical, title: "Laboratory Integration", desc: "Test orders, verified result uploads and status tracking end to end." },
  { icon: ClipboardList, title: "Pharmacy Management", desc: "Inventory, low-stock alerts, dispensing records and patient billing." },
  { icon: Bell, title: "Real-Time Notifications", desc: "Patients, doctors and staff stay in sync the moment anything changes." },
];

const STEPS = [
  { icon: Mic, title: "Patient submits symptoms", desc: "Through typed text or a voice recording in their own language." },
  { icon: Bot, title: "AI prepares a summary", desc: "A structured draft is generated and clearly labelled as AI output." },
  { icon: Stethoscope, title: "A professional reviews it", desc: "The patient confirms the transcript; a doctor reviews the summary." },
  { icon: BadgeCheck, title: "The doctor decides", desc: "Medical advice, prescriptions or further tests come from the doctor — never the AI." },
];

const ROLES = [
  { icon: Users, name: "Patient", desc: "Owns their health data end to end.", chips: ["Book appointments", "Voice symptoms", "Approve AI drafts"], accent: "blue" },
  { icon: Stethoscope, name: "Doctor", desc: "Clinical workspace for decisions.", chips: ["Patient queue", "Prescriptions", "Lab orders"], accent: "teal" },
  { icon: HeartPulse, name: "Nurse", desc: "Ward-level care coordination.", chips: ["Vitals", "Medication rounds", "Monitoring"], accent: "sky" },
  { icon: ScanText, name: "Laboratory Staff", desc: "From test order to verified report.", chips: ["Sample status", "Result upload", "History"], accent: "blue" },
  { icon: ClipboardList, name: "Pharmacist", desc: "Dispensing with full traceability.", chips: ["Verification", "Inventory", "Billing"], accent: "teal" },
  { icon: Building2, name: "Hospital Administrator", desc: "Runs the hospital operation.", chips: ["Staff", "Departments", "Analytics"], accent: "navy" },
  { icon: HeartHandshake, name: "Caregiver", desc: "Scoped, revocable support access.", chips: ["Reminders", "Care updates", "Permissions"], accent: "sky" },
] as const;

const ROLE_STYLES: Record<string, { chip: string; icon: string }> = {
  blue:  { chip: "bg-[#1769AA]/8 text-[#1769AA] ring-[#1769AA]/20", icon: "bg-[#1769AA]/10 text-[#1769AA]" },
  teal:  { chip: "bg-[#16B8A6]/8 text-[#0E8276] ring-[#16B8A6]/25", icon: "bg-[#16B8A6]/10 text-[#0E8276]" },
  sky:   { chip: "bg-[#102A43]/6 text-[#102A43] ring-[#102A43]/15", icon: "bg-[#102A43]/8 text-[#102A43]" },
  navy:  { chip: "bg-[#102A43]/6 text-[#102A43] ring-[#102A43]/15", icon: "bg-gradient-to-br from-[#1769AA] to-[#102A43] text-white" },
};

const SECURITY_ITEMS = [
  { icon: Lock, t: "Patient data protection", d: "Records leave storage only under an active, scoped grant." },
  { icon: ShieldCheck, t: "Role-based access", d: "Every portal is bounded to its role and hospital tenant." },
  { icon: HeartHandshake, t: "Consent management", d: "Patients grant, see, revoke and expire access themselves." },
  { icon: FileText, t: "Secure medical records", d: "Uploads, history and reports stay attached to the right patient." },
  { icon: Building2, t: "Hospital connectivity", d: "Departments, labs and pharmacies interoperate through one platform." },
  { icon: BadgeCheck, t: "Human-reviewed AI summaries", d: "No AI output becomes part of the record without doctor approval." },
];

const CAPABILITY_STATS = [
  { icon: Users, label: "Connected healthcare roles", value: "8 role-specific portals" },
  { icon: Bot, label: "AI-assisted summaries", value: "4-step human-in-the-loop workflow" },
  { icon: Mic, label: "Multilingual symptom input", value: "English · Hindi · Odia · Telugu" },
  { icon: Lock, label: "Secure data management", value: "Consent-gated record access" },
];

// ─────────────────────────────────────────────────────────────────────────
//  Page
// ─────────────────────────────────────────────────────────────────────────

export default function Landing() {
  const reduced = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("home");
  const [menuOpen, setMenuOpen] = useState(false);

  // Sticky navbar: solidify once the page scrolls.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Active section indicator.
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    NAV_LINKS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const scrollTo = (id: string) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };

  return (
    <div className="min-h-screen bg-[#F5F9FC] text-[#142D4E]">
      {/* ── Navigation ──────────────────────────────────────────────── */}
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 transition-all duration-300",
          scrolled
            ? "border-b border-[#D9E6F2]/70 bg-white/85 shadow-[0_8px_30px_-18px_rgba(16,42,67,0.35)] backdrop-blur-xl"
            : "bg-transparent"
        )}
      >
        <div className="container flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#1769AA] to-[#102A43] text-white shadow-card">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold tracking-tight text-[#102A43]">Medicure AI</p>
              <p className="text-[11px] text-[#64748B]">Healthcare, intelligently</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map(l => (
              <button
                key={l.id}
                onClick={() => scrollTo(l.id)}
                className={cn(
                  "relative rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active === l.id ? "text-[#1769AA]" : "text-[#64748B] hover:text-[#142D4E]"
                )}
              >
                {l.label}
                {active === l.id && (
                  <motion.span
                    layoutId="nav-underline"
                    className="absolute inset-x-3 -bottom-0.5 h-[3px] rounded-full bg-gradient-to-r from-[#1769AA] to-[#16B8A6]"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Button variant="ghost" asChild className="btn-press text-[#142D4E] hover:bg-[#102A43]/5">
              <Link to="/login">Sign In</Link>
            </Button>
            <Button asChild className="btn-press bg-gradient-to-r from-[#1769AA] to-[#16B8A6] text-white shadow-card hover:opacity-95">
              <Link to="/register">Get Started</Link>
            </Button>
            <button
              className="rounded-lg p-2 text-[#142D4E] transition-colors hover:bg-[#102A43]/5 md:hidden"
              onClick={() => setMenuOpen(v => !v)}
              aria-label="Toggle menu"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {menuOpen && (
            <motion.nav
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden border-t border-[#D9E6F2]/70 bg-white/95 backdrop-blur-xl md:hidden"
            >
              <div className="container flex flex-col gap-1 py-3">
                {NAV_LINKS.map(l => (
                  <button
                    key={l.id}
                    onClick={() => scrollTo(l.id)}
                    className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#142D4E] transition-colors hover:bg-[#102A43]/5"
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section id="home" className="relative overflow-hidden pt-16">
        {/* background: light gradient, teal glows, sparse particles */}
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-white via-[#F5F9FC] to-[#EFF6FB]" />
        <motion.div
          aria-hidden
          className="absolute -left-24 top-24 -z-10 h-80 w-80 rounded-full bg-[#16B8A6]/15 blur-3xl"
          animate={reduced ? {} : { y: [0, 30, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          aria-hidden
          className="absolute -right-20 top-1/3 -z-10 h-96 w-96 rounded-full bg-[#1769AA]/12 blur-3xl"
          animate={reduced ? {} : { y: [0, -26, 0] }}
          transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
        />
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 grid-lines opacity-60" />
        {[
          "left-[12%] top-[18%]", "left-[46%] top-[10%]", "right-[8%] top-[26%]",
          "left-[8%] bottom-[22%]", "right-[38%] bottom-[12%]",
        ].map((pos, i) => (
          <span
            key={i}
            aria-hidden
            className={cn("particle absolute -z-10 h-1.5 w-1.5 rounded-full bg-[#16B8A6]/50", pos)}
            style={{ animationDelay: `${i * 1.4}s` }}
          />
        ))}

        <div className="container grid items-center gap-12 pb-16 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:pb-24 lg:pt-16">
          {/* LEFT — copy */}
          <FadeIn className="max-w-xl space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#1769AA]/20 bg-white/80 px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-[#1769AA] shadow-card backdrop-blur">
              <Sparkles className="h-3.5 w-3.5 text-[#16B8A6]" />
              AI POWERED • CONSENT FIRST • SMART HEALTHCARE
            </div>

            <h1 className="text-4xl font-extrabold leading-[1.06] tracking-tight text-[#102A43] sm:text-5xl xl:text-6xl">
              Smarter Healthcare.
              <br />
              <span className="bg-gradient-to-r from-[#1769AA] to-[#16B8A6] bg-clip-text text-transparent">
                Better Decisions.
              </span>
              <br />
              Healthier Lives.
            </h1>

            <p className="text-base leading-relaxed text-[#64748B] sm:text-lg">
              Connecting patients, doctors, hospitals, laboratories, and pharmacies through intelligent
              healthcare technology. Experience secure medical records, AI-powered symptom analysis, and
              connected healthcare management.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg" asChild className="btn-press h-12 bg-gradient-to-r from-[#1769AA] to-[#16B8A6] px-7 text-[15px] font-semibold text-white shadow-card-hover">
                <Link to="/register">
                  Get Started <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <button
                onClick={() => scrollTo("features")}
                className="btn-press inline-flex h-12 items-center gap-2 rounded-xl border border-[#1769AA]/30 bg-white/70 px-7 text-[15px] font-semibold text-[#1769AA] shadow-card transition-colors hover:bg-white"
              >
                Explore Features
              </button>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-sm text-[#64748B]">
              {[
                { icon: Lock, t: "Secure Health Records" },
                { icon: Bot, t: "AI-Assisted Healthcare" },
                { icon: BadgeCheck, t: "Human-Reviewed Medical Decisions" },
              ].map(x => (
                <span key={x.t} className="flex items-center gap-1.5">
                  <x.icon className="h-4 w-4 text-[#16B8A6]" /> {x.t}
                </span>
              ))}
            </div>
          </FadeIn>

          {/* RIGHT — animated physician + floating cards */}
          <div className="relative mx-auto w-full max-w-[30rem]">
            <HeroDoctor />
            <FloatingCards />
          </div>
        </div>

        {/* curved divider into the next section */}
        <svg aria-hidden viewBox="0 0 1440 90" preserveAspectRatio="none" className="curve-divider block h-14 w-full">
          <path d="M0 90 C360 10 1080 10 1440 90 L1440 90 L0 90 Z" fill="#F5F9FC" />
        </svg>
      </section>

      {/* ── Features ─────────────────────────────────────────────────── */}
      <section id="features" className="scroll-mt-20 bg-[#F5F9FC] py-16">
        <div className="container">
          <FadeIn className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#16B8A6]">Features</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#102A43]">
              A complete healthcare operating platform
            </h2>
            <p className="mt-3 text-[#64748B]">
              One connected system for every participant in a patient's care.
            </p>
          </FadeIn>

          <Stagger className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4" delay={0.05}>
            {FEATURES.map(f => (
              <StaggerItem key={f.title}>
                <Card className="group h-full border-[#D9E6F2]/80 bg-white p-5 transition-all duration-300 hover:-translate-y-1.5 hover:border-[#16B8A6]/40 hover:shadow-card-hover">
                  <div className="mb-4 inline-flex rounded-xl bg-gradient-to-br from-[#1769AA]/10 to-[#16B8A6]/10 p-2.5 text-[#1769AA] transition-colors group-hover:text-[#0E8276]">
                    <f.icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-bold text-[#142D4E]">{f.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#64748B]">{f.desc}</p>
                </Card>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────────────── */}
      <section id="how" className="scroll-mt-20 bg-white py-16">
        <div className="container">
          <FadeIn className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#16B8A6]">How it works</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#102A43]">
              From symptom to approved record
            </h2>
            <p className="mt-3 text-[#64748B]">
              AI supports medical professionals — it never replaces them.
            </p>
          </FadeIn>

          <div className="relative mt-14">
            <div className="absolute left-0 right-0 top-7 hidden h-0.5 bg-gradient-to-r from-transparent via-[#1769AA]/25 to-transparent lg:block" />
            <Stagger className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4" delay={0.05}>
              {STEPS.map((s, i) => (
                <StaggerItem key={s.title} className="relative">
                  <div className="relative z-10 mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D9E6F2] bg-white text-[#1769AA] shadow-card">
                    <s.icon className="h-6 w-6" />
                    <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#1769AA] to-[#16B8A6] text-[11px] font-bold text-white">
                      {i + 1}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#142D4E]">{s.title}</h3>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#64748B]">{s.desc}</p>
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </div>
      </section>

      {/* ── Roles ────────────────────────────────────────────────────── */}
      <section id="roles" className="scroll-mt-20 bg-[#F5F9FC] py-16">
        <div className="container">
          <FadeIn className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#16B8A6]">User roles</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#102A43]">
              Seven portals, one platform
            </h2>
            <p className="mt-3 text-[#64748B]">
              Every participant works in a workspace shaped for their responsibility.
            </p>
          </FadeIn>

          <Stagger className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" delay={0.05}>
            {ROLES.map(r => {
              const st = ROLE_STYLES[r.accent];
              return (
                <StaggerItem key={r.name}>
                  <Card className="h-full border-[#D9E6F2]/80 bg-white p-5 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-card-hover">
                    <div className={cn("mb-3 inline-flex rounded-xl p-2.5", st.icon)}>
                      <r.icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-sm font-bold text-[#142D4E]">{r.name}</h3>
                    <p className="mt-1 text-[13px] text-[#64748B]">{r.desc}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {r.chips.map(c => (
                        <span key={c} className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-medium ring-1 ring-inset", st.chip)}>
                          {c}
                        </span>
                      ))}
                    </div>
                  </Card>
                </StaggerItem>
              );
            })}
          </Stagger>
        </div>
      </section>

      {/* ── AI Assistant ─────────────────────────────────────────────── */}
      <section id="ai" className="scroll-mt-20 bg-white py-16">
        <div className="container grid items-center gap-12 lg:grid-cols-2">
          <FadeIn className="order-2 space-y-5 lg:order-1">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#16B8A6]">AI Assistant</p>
            <h2 className="text-3xl font-bold tracking-tight text-[#102A43]">
              Meet your healthcare copilot
            </h2>
            <p className="text-[#64748B]">
              Speak your symptoms, review the transcript, and receive a structured draft summary.
              Every AI output is labelled, editable by you, and approved by a qualified doctor before
              it touches your medical record.
            </p>
            <ul className="space-y-2 text-sm text-[#64748B]">
              {[
                "Voice recording with playback before submission",
                "Editable transcripts in four languages",
                "Urgency guidance and doctor questions, drafted by AI",
              ].map(li => (
                <li key={li} className="flex items-center gap-2">
                  <BadgeCheck className="h-4 w-4 shrink-0 text-[#16B8A6]" /> {li}
                </li>
              ))}
            </ul>
            <Button size="lg" asChild className="btn-press bg-gradient-to-r from-[#1769AA] to-[#16B8A6] text-white shadow-card-hover">
              <Link to="/register">
                Try the AI assistant <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </FadeIn>

          <FadeIn delay={0.12} className="order-1 lg:order-2">
            <Card className="overflow-hidden border-[#D9E6F2]/80 bg-white p-0 shadow-card-hover">
              <div className="flex items-center gap-2 bg-gradient-to-r from-[#102A43] to-[#1769AA] px-5 py-3.5 text-white">
                <motion.span
                  animate={reduced ? {} : { rotate: [0, -8, 8, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                  className="rounded-lg bg-white/15 p-1.5"
                >
                  <Bot className="h-4 w-4" />
                </motion.span>
                <span className="text-sm font-semibold">Medicure AI Assistant</span>
                <span className="ml-auto rounded-full bg-white/15 px-2 py-0.5 text-[11px]">Draft preview</span>
              </div>

              <div className="space-y-4 p-5">
                <div className="flex justify-end">
                  <div className="rounded-2xl rounded-br-sm bg-[#1769AA] px-4 py-2.5 text-sm text-white">
                    I have fever and headache since yesterday.
                  </div>
                </div>

                {/* voice recording interface */}
                <div className="flex items-center gap-3 rounded-xl border border-[#D9E6F2] bg-[#F5F9FC] px-4 py-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FDE8EA] text-[#E05260]">
                    <Mic className="h-4 w-4" />
                  </div>
                  <div className="flex h-6 flex-1 items-end gap-1">
                    {[8, 16, 24, 14, 20, 10, 22, 12].map((h, i) => (
                      <motion.span
                        key={i}
                        className="w-1.5 rounded-full bg-[#16B8A6]/70"
                        style={{ height: h }}
                        animate={reduced ? {} : { height: [h, h * 0.4 + 4, h] }}
                        transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.09 }}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] font-medium text-[#64748B]">0:04</span>
                </div>

                {/* typing indicator → labelled draft */}
                <div className="flex gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#16B8A6]/15 text-[#0E8276]">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center gap-1">
                      {[0, 1, 2].map(d => (
                        <motion.span
                          key={d}
                          className="h-1.5 w-1.5 rounded-full bg-[#64748B]/60"
                          animate={reduced ? {} : { opacity: [0.3, 1, 0.3] }}
                          transition={{ duration: 1, repeat: Infinity, delay: d * 0.18 }}
                        />
                      ))}
                      <span className="ml-2 text-[11px] text-[#64748B]">Analysing symptoms…</span>
                    </div>
                    <div className="max-w-sm rounded-2xl rounded-tl-sm border border-[#16B8A6]/30 bg-[#16B8A6]/5 px-4 py-3 text-sm">
                      <p className="font-semibold text-[#0E8276]">Draft summary — pending doctor review</p>
                      <p className="mt-1 text-[#64748B]">
                        Reported: fever, headache (1 day). Suggested urgency: prompt review.
                        Missing info: temperature readings, medications taken.
                      </p>
                      <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-[#B45309]">
                        <MessageSquare className="h-3.5 w-3.5" />
                        AI-generated · not a diagnosis · doctor approval required
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </FadeIn>
        </div>
      </section>

      {/* ── Security ────────────────────────────────────────────────── */}
      <section id="security" className="scroll-mt-20 bg-gradient-to-br from-[#102A43] via-[#132F4C] to-[#1769AA]/90 py-16 text-white">
        <div className="container">
          <FadeIn className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#16B8A6]">Security &amp; privacy</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">Consent-first by design</h2>
            <p className="mt-3 text-white/70">
              Access to medical information is a granted privilege — never a default.
            </p>
          </FadeIn>

          <Stagger className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" delay={0.05}>
            {SECURITY_ITEMS.map(item => (
              <StaggerItem key={item.t}>
                <div className="h-full rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur transition-colors hover:bg-white/10">
                  <div className="mb-3 inline-flex rounded-xl bg-[#16B8A6]/15 p-2.5 text-[#16B8A6]">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-bold">{item.t}</h3>
                  <p className="mt-1 text-[13px] text-white/70">{item.d}</p>
                </div>
              </StaggerItem>
            ))}
          </Stagger>

          <p className="mx-auto mt-8 max-w-2xl text-center text-[11px] text-white/50">
            This section describes the platform's access-control architecture. It does not assert
            external certifications or compliance attestations.
          </p>
        </div>
      </section>

      {/* ── Platform capabilities (explicitly non-metric) ────────────── */}
      <section className="bg-[#F5F9FC] py-16">
        <div className="container">
          <FadeIn className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#16B8A6]">Platform capabilities</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#102A43]">
              Built for connected care
            </h2>
          </FadeIn>
          <Stagger className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" delay={0.05}>
            {CAPABILITY_STATS.map(s => (
              <StaggerItem key={s.label}>
                <Card className="h-full border-[#D9E6F2]/80 bg-white p-5 text-center transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover">
                  <div className="mx-auto mb-3 inline-flex rounded-xl bg-gradient-to-br from-[#1769AA]/10 to-[#16B8A6]/10 p-2.5 text-[#1769AA]">
                    <s.icon className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-bold text-[#142D4E]">{s.value}</p>
                  <p className="mt-1 text-xs text-[#64748B]">{s.label}</p>
                </Card>
              </StaggerItem>
            ))}
          </Stagger>
          <p className="mt-6 text-center text-[11px] text-[#64748B]">
            Illustrative platform overview — these are product capabilities, not usage metrics.
          </p>
        </div>
      </section>

      {/* ── Testimonials: intentionally omitted ──────────────────────────
          No genuine testimonials exist for this demo build; fabricating them
          would misrepresent the product. Add this section only with real,
          attributed user feedback. */}

      {/* ── CTA band ─────────────────────────────────────────────────── */}
      <section className="bg-white py-14">
        <div className="container">
          <FadeIn>
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#102A43] via-[#1769AA] to-[#16B8A6] px-8 py-12 text-center shadow-card-hover">
              <Activity className="absolute -left-6 -top-6 h-32 w-32 text-white/10" />
              <Activity className="absolute -bottom-8 -right-8 h-40 w-40 text-white/10" />
              <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Bring smarter healthcare to your hospital
              </h2>
              <p className="mx-auto mt-2 max-w-xl text-sm text-white/75">
                Set up your hospital, invite your staff, and start seeing patients in a consent-first
                workspace with AI that assists your doctors.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Button size="lg" asChild className="btn-press bg-white px-7 font-semibold text-[#1769AA] hover:bg-white/95">
                  <Link to="/register">
                    Get Started <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild className="btn-press border-white/40 bg-transparent px-7 font-semibold text-white hover:bg-white/10">
                  <Link to="/login">Sign In</Link>
                </Button>
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      <Footer />
    </div>
  );
}
