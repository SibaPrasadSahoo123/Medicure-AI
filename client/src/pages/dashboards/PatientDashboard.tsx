import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  FileText,
  HeartHandshake,
  Receipt,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { AppointmentStatusBadge } from "@/components/shared/StatusBadge";
import { ErrorState } from "@/components/shared/ErrorState";
import { useApi } from "@/hooks/useApi";
import {
  appointmentsService,
  consentsService,
  invoicesService,
  patientsService,
} from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { nameOf } from "@/lib/format";
import type {
  Appointment,
  Consent,
  Invoice,
  ListResponse,
  PatientProfile,
} from "@/types";

// ── Types ────────────────────────────────────────────────────────────────────

interface Bundle {
  appointments: ListResponse<Appointment>;
  consents: ListResponse<Consent>;
  invoices: ListResponse<Invoice>;
  patient: PatientProfile | null;
  records: ListResponse<{ _id: string; type: string; title?: string }> | null;
  hasAiSummary: boolean;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

// ── Stat Card ─────────────────────────────────────────────────────────────────

interface StatProps {
  label: string;
  value: string;
  icon: React.ElementType;
  sub?: string;
  accent: "navy" | "teal" | "blue" | "amber";
  to: string;
}

const ACCENT_STYLES = {
  navy:  { bg: "bg-primary/8",   iconBg: "bg-primary/15",   iconColor: "text-primary",   border: "border-primary/15" },
  teal:  { bg: "bg-teal-50",    iconBg: "bg-teal-100",     iconColor: "text-teal-600",  border: "border-teal-200" },
  blue:  { bg: "bg-blue-50",    iconBg: "bg-blue-100",     iconColor: "text-blue-600",  border: "border-blue-200" },
  amber: { bg: "bg-amber-50",   iconBg: "bg-amber-100",    iconColor: "text-amber-600", border: "border-amber-200" },
};

function StatCard({ label, value, icon: Icon, sub, accent, to }: StatProps) {
  const s = ACCENT_STYLES[accent];
  return (
    <Link to={to} className="group">
      <Card className={`relative overflow-hidden border p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${s.bg} ${s.border}`}>
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="mt-2 text-3xl font-bold text-foreground">{value}</p>
            {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
          </div>
          <div className={`rounded-xl p-2.5 ${s.iconBg}`}>
            <Icon className={`h-5 w-5 ${s.iconColor}`} />
          </div>
        </div>
        <div className={`mt-3 flex items-center gap-1 text-xs font-medium ${s.iconColor} opacity-0 transition-opacity group-hover:opacity-100`}>
          View details <ArrowRight className="h-3 w-3" />
        </div>
      </Card>
    </Link>
  );
}

// ── Skeleton dashboard ────────────────────────────────────────────────────────

function DashboardSkeleton() {
  return (
    <div className="space-y-8">
      {/* Hero */}
      <div className="rounded-2xl border bg-card p-8">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="mt-2 h-4 w-96" />
        <Skeleton className="mt-5 h-10 w-44" />
      </div>
      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32 rounded-xl" />)}
      </div>
      {/* Sections */}
      <Skeleton className="h-64 rounded-xl" />
      <Skeleton className="h-48 rounded-xl" />
    </div>
  );
}

// ── Appointment card ──────────────────────────────────────────────────────────

function AppointmentCard({ appt }: { appt: Appointment }) {
  const hospital = typeof appt.hospitalId === "object" && appt.hospitalId !== null
    ? appt.hospitalId.name : "—";
  const doctor = nameOf(appt.doctorId);
  const dateStr = String(appt.slot.date).slice(0, 10);

  const statusIcons: Record<string, React.ElementType> = {
    pending:         Clock,
    confirmed:       CheckCircle2,
    in_consultation: TrendingUp,
    completed:       CheckCircle2,
    cancelled:       AlertCircle,
    no_show:         AlertCircle,
  };
  const StatusIcon = statusIcons[appt.status] ?? Clock;

  return (
    <div className="flex items-start gap-4 rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-sm">
      <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10 text-primary">
        <span className="text-[11px] font-bold leading-none uppercase">
          {new Date(dateStr).toLocaleString("default", { month: "short" })}
        </span>
        <span className="text-lg font-extrabold leading-none">
          {new Date(dateStr).getDate()}
        </span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-sm font-semibold truncate">{doctor}</p>
          <AppointmentStatusBadge status={appt.status} />
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{hospital}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {dateStr} · {appt.slot.startTime}
        </p>
        {appt.reason && (
          <p className="mt-1 truncate text-xs italic text-muted-foreground">"{appt.reason}"</p>
        )}
      </div>
      <StatusIcon className={`mt-1 h-4 w-4 shrink-0 ${
        appt.status === "completed"  ? "text-emerald-500" :
        appt.status === "confirmed"  ? "text-blue-500" :
        appt.status === "cancelled"  ? "text-red-400" :
        "text-amber-500"
      }`} />
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function PatientDashboard() {
  const { user } = useAuth();
  const firstName = user?.name?.split(" ")[0] ?? "there";
  const [revoking, setRevoking] = useState<string | null>(null);

  const { data, loading, error, refetch } = useApi<Bundle>(async () => {
    const [appointments, consents, invoices, me] = await Promise.all([
      appointmentsService.list({ limit: 100 }),
      consentsService.list({ limit: 100 }),
      invoicesService.list({ limit: 100 }),
      patientsService.me().catch(() => null),
    ]);
    let records = null;
    let hasAiSummary = false;
    if (me?.patient) {
      records = await patientsService.records(me.patient._id).catch(() => ({
        success: true, items: [], total: 0, page: 1, limit: 20, pages: 0,
      }));
      hasAiSummary = records.items.some((r) => r.type === "ai_summary");
    }
    return { appointments, consents, invoices, patient: me?.patient ?? null, records, hasAiSummary };
  });

  const revokeConsent = async (id: string) => {
    setRevoking(id);
    try {
      await consentsService.revoke(id);
      toast.success("Consent revoked. Access stopped immediately.");
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to revoke"));
    } finally {
      setRevoking(null);
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (error || !data) {
    return <ErrorState message={error ?? "Failed to load dashboard"} onRetry={refetch} />;
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const upcoming = data.appointments.items.filter(
    (a) => ["pending", "confirmed"].includes(a.status) && String(a.slot.date).slice(0, 10) >= todayStr
  );
  const activeConsents = data.consents.items.filter((c) => c.status === "active");
  const unpaid = data.invoices.items.filter((i) => ["pending", "unpaid"].includes(i.status));
  const nextAppt = upcoming.sort((a, b) =>
    String(a.slot.date).localeCompare(String(b.slot.date))
  )[0];

  const stats: StatProps[] = [
    {
      label: "Upcoming",
      value: String(upcoming.length),
      icon: CalendarDays,
      sub: nextAppt ? `Next: ${String(nextAppt.slot.date).slice(0, 10)}` : "No upcoming",
      accent: "navy",
      to: "/app/patient/history",
    },
    {
      label: "Active Consents",
      value: String(activeConsents.length),
      icon: ShieldCheck,
      sub: "Healthcare authorizations",
      accent: "teal",
      to: "/app/patient/consents",
    },
    {
      label: "Medical Records",
      value: String(data.records?.total ?? 0),
      icon: FileText,
      sub: "Documents & reports",
      accent: "blue",
      to: "/app/patient/records",
    },
    {
      label: "Pending Bills",
      value: String(unpaid.length),
      icon: Receipt,
      sub: unpaid.length > 0 ? "Payment required" : "All clear",
      accent: unpaid.length > 0 ? "amber" : "teal",
      to: "/app/patient/bills",
    },
  ];

  return (
    <div className="space-y-8">

      {/* ── Hero section ─────────────────────────────────────────────────── */}
      <div
        className="relative overflow-hidden rounded-2xl border border-primary/10 bg-gradient-to-br from-[#102A43] to-[#0D3251] p-8 text-white"
        style={{
          backgroundImage:
            "radial-gradient(circle at 90% 10%, rgba(13,148,136,.25) 0%, transparent 50%)," +
            "radial-gradient(circle at 10% 90%, rgba(13,148,136,.15) 0%, transparent 50%)",
        }}
      >
        {/* Decorative rings */}
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full border border-white/5" />
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full border border-white/5" />

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-1 inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1">
              <HeartHandshake className="h-3.5 w-3.5 text-teal-300" />
              <span className="text-xs font-semibold text-teal-300">Patient Portal</span>
            </div>
            <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
              {greeting()}, {firstName} 👋
            </h1>
            <p className="mt-1.5 max-w-md text-sm text-white/60">
              Your health, your control. Manage appointments, records, and care in one place.
            </p>
            {data.hasAiSummary && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-teal-400/30 bg-teal-500/10 px-3.5 py-2">
                <Sparkles className="h-4 w-4 text-teal-300" />
                <span className="text-xs font-medium text-teal-200">
                  AI health summary ready for review
                </span>
                <Link
                  to="/app/patient/ai-summary"
                  className="ml-auto text-xs font-semibold text-teal-300 underline-offset-2 hover:underline"
                >
                  Review →
                </Link>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5 sm:flex-nowrap">
            <Button
              asChild
              className="bg-white text-primary hover:bg-white/90 font-semibold shadow-lg shadow-black/20"
            >
              <Link to="/app/patient/book">
                <CalendarDays className="h-4 w-4" />
                Book Appointment
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              <Link to="/app/patient/ai-upload">
                <Sparkles className="h-4 w-4" />
                AI Summary
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* ── Stats grid ───────────────────────────────────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => <StatCard key={s.label} {...s} />)}
      </div>

      {/* ── Appointments + Consents ───────────────────────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-5">

        {/* Appointments — wider */}
        <div className="lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">My Appointments</h2>
              <p className="text-xs text-muted-foreground">
                {upcoming.length} upcoming · {data.appointments.total} total
              </p>
            </div>
            <div className="flex gap-2">
              <Button asChild variant="ghost" size="sm" className="text-xs">
                <Link to="/app/patient/history">
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
              <Button asChild size="sm" className="text-xs">
                <Link to="/app/patient/book">
                  <CalendarDays className="h-3.5 w-3.5" /> Book
                </Link>
              </Button>
            </div>
          </div>

          {data.appointments.items.length === 0 ? (
            <Card className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <div className="rounded-2xl bg-muted p-4">
                <CalendarDays className="h-7 w-7 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-semibold">No appointments yet</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Book your first appointment to get started.
                </p>
              </div>
              <Button asChild size="sm">
                <Link to="/app/patient/book">Book now</Link>
              </Button>
            </Card>
          ) : (
            <div className="space-y-3">
              {data.appointments.items.slice(0, 5).map((a) => (
                <AppointmentCard key={a._id} appt={a} />
              ))}
              {data.appointments.items.length > 5 && (
                <Link
                  to="/app/patient/history"
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-border py-3 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  +{data.appointments.items.length - 5} more appointments
                  <ArrowRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Consents + Quick links — narrower */}
        <div className="lg:col-span-2 space-y-4">

          {/* Quick navigation */}
          <Card className="p-4">
            <h3 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Quick Access
            </h3>
            <div className="space-y-1">
              {[
                { icon: FileText,    label: "Medical Records",  to: "/app/patient/records",  color: "text-blue-600"   },
                { icon: Receipt,     label: "Bills & Invoices", to: "/app/patient/bills",    color: "text-amber-600"  },
                { icon: ShieldCheck, label: "My Consents",      to: "/app/patient/consents", color: "text-teal-600"   },
                { icon: HeartHandshake, label: "AI Summary",    to: "/app/patient/ai-summary", color: "text-purple-600" },
              ].map(({ icon: Icon, label, to, color }) => (
                <Link
                  key={to}
                  to={to}
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-muted group"
                >
                  <Icon className={`h-4 w-4 shrink-0 ${color}`} />
                  <span className="flex-1 text-sm font-medium">{label}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/0 transition-opacity group-hover:text-muted-foreground/70" />
                </Link>
              ))}
            </div>
          </Card>

          {/* Active consents */}
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Active Consents</h3>
              <Link to="/app/patient/consents" className="text-xs font-medium text-primary hover:underline">
                Manage
              </Link>
            </div>

            {activeConsents.length === 0 ? (
              <div className="rounded-lg bg-muted/40 p-4 text-center">
                <ShieldCheck className="mx-auto mb-2 h-6 w-6 text-muted-foreground/50" />
                <p className="text-xs text-muted-foreground">No active consents</p>
              </div>
            ) : (
              <div className="space-y-2">
                {activeConsents.slice(0, 3).map((c) => {
                  const name =
                    c.hospitalId && typeof c.hospitalId === "object"
                      ? (c.hospitalId as { name: string }).name
                      : c.grantedToId && typeof c.grantedToId === "object"
                      ? (c.grantedToId as { name: string }).name
                      : c.grantedToType;
                  const daysLeft = Math.max(0, Math.ceil(
                    (new Date(c.expiresAt).getTime() - Date.now()) / 86400000
                  ));
                  return (
                    <div
                      key={c._id}
                      className="flex items-start justify-between gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold capitalize">{name}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {daysLeft === 0 ? "Expires today" : `${daysLeft}d left`}
                        </p>
                      </div>
                      <Dialog>
                        <DialogTrigger asChild>
                          <button
                            className="text-[10px] font-medium text-destructive hover:underline shrink-0"
                            disabled={revoking === c._id}
                          >
                            Revoke
                          </button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Revoke this consent?</DialogTitle>
                            <DialogDescription>
                              Revoking will immediately stop access to your records for this grantee.
                              This cannot be undone.
                            </DialogDescription>
                          </DialogHeader>
                          <DialogFooter>
                            <DialogClose asChild>
                              <Button variant="outline">Cancel</Button>
                            </DialogClose>
                            <Button
                              variant="destructive"
                              disabled={revoking === c._id}
                              onClick={() => revokeConsent(c._id)}
                            >
                              {revoking === c._id ? "Revoking…" : "Revoke access"}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </div>
                  );
                })}
                {activeConsents.length > 3 && (
                  <Link
                    to="/app/patient/consents"
                    className="block pt-1 text-center text-xs font-medium text-primary hover:underline"
                  >
                    +{activeConsents.length - 3} more consents
                  </Link>
                )}
              </div>
            )}
          </Card>

          {/* Pending bills alert */}
          {unpaid.length > 0 && (
            <Card className="border-amber-200 bg-amber-50/60 p-4">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-amber-100 p-2">
                  <Receipt className="h-4 w-4 text-amber-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-amber-800">
                    {unpaid.length} pending bill{unpaid.length > 1 ? "s" : ""}
                  </p>
                  <p className="text-xs text-amber-700">Review and pay your outstanding invoices.</p>
                </div>
              </div>
              <Button asChild size="sm" variant="outline" className="mt-3 w-full border-amber-300 text-amber-700 hover:bg-amber-100 hover:text-amber-800">
                <Link to="/app/patient/bills">
                  <Receipt className="h-3.5 w-3.5" /> View Bills
                </Link>
              </Button>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
