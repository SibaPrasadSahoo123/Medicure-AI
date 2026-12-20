/**
 * PatientMedicalHistory — the centralised medical record hub.
 *
 * Shows a unified chronological timeline of all medical events for the
 * authenticated patient, pulled from the real Express/MongoDB backend via
 * GET /api/timeline. Every event type (appointment, consultation,
 * prescription, lab order/result, medical document, invoice, payment,
 * vitals) is surfaced in one feed. No invented or demo data is ever shown.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity, ArrowRight, BadgeCheck, CalendarDays, CheckCircle2,
  ClipboardList, FileText, FlaskConical, HeartPulse, Loader2,
  Pill, Receipt, ShieldCheck, Sparkles, Stethoscope,
} from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FadeIn, Stagger, StaggerItem } from "@/components/shared/motion";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { useApi } from "@/hooks/useApi";
import {
  timelineService,
  appointmentsService,
  prescriptionsService,
  labService,
  invoicesService,
} from "@/services/resources";
import { formatDate, formatDateTime, money, nameOf } from "@/lib/format";
import type { TimelineEvent, TimelineEventType } from "@/types";

// ── Types ─────────────────────────────────────────────────────────────────────

type FilterType = "all" | TimelineEventType;

const FILTER_TABS: { key: FilterType; label: string; icon: React.ElementType }[] = [
  { key: "all",            label: "All events",    icon: Activity },
  { key: "appointment",   label: "Appointments",  icon: CalendarDays },
  { key: "consultation",  label: "Consultations", icon: Stethoscope },
  { key: "prescription",  label: "Prescriptions", icon: Pill },
  { key: "lab_order",     label: "Lab tests",     icon: FlaskConical },
  { key: "lab_result",    label: "Lab results",   icon: BadgeCheck },
  { key: "medical_record",label: "Documents",     icon: FileText },
  { key: "invoice",       label: "Invoices",      icon: Receipt },
  { key: "payment",       label: "Payments",      icon: ShieldCheck },
  { key: "vitals",        label: "Vitals",        icon: HeartPulse },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function statusColor(status?: string): string {
  switch (status) {
    case "confirmed":    return "text-blue-600 bg-blue-50 border-blue-200";
    case "completed":    return "text-emerald-600 bg-emerald-50 border-emerald-200";
    case "approved":     return "text-emerald-600 bg-emerald-50 border-emerald-200";
    case "captured":     return "text-emerald-600 bg-emerald-50 border-emerald-200";
    case "pending":      return "text-amber-600 bg-amber-50 border-amber-200";
    case "created":      return "text-amber-600 bg-amber-50 border-amber-200";
    case "ordered":      return "text-blue-600 bg-blue-50 border-blue-200";
    case "in_progress":  return "text-purple-600 bg-purple-50 border-purple-200";
    case "failed":       return "text-red-600 bg-red-50 border-red-200";
    case "cancelled":    return "text-red-600 bg-red-50 border-red-200";
    case "refunded":     return "text-slate-600 bg-slate-50 border-slate-200";
    default:             return "text-slate-600 bg-slate-50 border-slate-200";
  }
}

function iconForType(type: TimelineEventType): React.ElementType {
  const map: Record<TimelineEventType, React.ElementType> = {
    appointment:    CalendarDays,
    consultation:   Stethoscope,
    prescription:   Pill,
    lab_order:      FlaskConical,
    lab_result:     BadgeCheck,
    medical_record: FileText,
    payment:        ShieldCheck,
    invoice:        Receipt,
    vitals:         HeartPulse,
  };
  return map[type] ?? Activity;
}

function colorForType(type: TimelineEventType): string {
  const map: Record<TimelineEventType, string> = {
    appointment:    "bg-blue-100 text-blue-600",
    consultation:   "bg-teal-100 text-teal-700",
    prescription:   "bg-green-100 text-green-700",
    lab_order:      "bg-cyan-100 text-cyan-700",
    lab_result:     "bg-emerald-100 text-emerald-700",
    medical_record: "bg-purple-100 text-purple-700",
    payment:        "bg-amber-100 text-amber-700",
    invoice:        "bg-orange-100 text-orange-700",
    vitals:         "bg-pink-100 text-pink-700",
  };
  return map[type] ?? "bg-muted text-muted-foreground";
}

// ── Single timeline event card ────────────────────────────────────────────────

function TimelineCard({ event }: { event: TimelineEvent }) {
  const Icon = iconForType(event.type);
  const iconCls = colorForType(event.type);

  return (
    <div className="relative flex gap-4">
      {/* Timeline line + dot */}
      <div className="flex flex-col items-center">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${iconCls}`}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="mt-1 flex-1 w-px bg-border" />
      </div>

      {/* Event body */}
      <Card className="mb-4 flex-1 overflow-hidden p-4 hover:shadow-sm transition-shadow">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-foreground">{event.title}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {formatDateTime(event.date)}
              {event.doctor && <> · Dr. {event.doctor}</>}
              {event.hospital && <> · {event.hospital}</>}
            </p>
          </div>
          {event.status && (
            <Badge className={`mt-1 shrink-0 self-start border text-[10px] font-medium sm:mt-0 ${statusColor(event.status)}`}>
              {event.status.replace(/_/g, " ")}
            </Badge>
          )}
        </div>

        {/* Type-specific details */}
        {event.type === "prescription" && event.items && event.items.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {event.items.slice(0, 4).map(it => (
              <span key={it._id} className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
                {it.medicineName}{it.dosage ? ` · ${it.dosage}` : ""}
              </span>
            ))}
            {event.items.length > 4 && (
              <span className="text-[10px] text-muted-foreground">+{event.items.length - 4} more</span>
            )}
          </div>
        )}

        {event.type === "consultation" && (event.diagnosis || event.notes) && (
          <p className="mt-1.5 text-xs text-muted-foreground">
            {event.diagnosis && <span className="font-medium">Diagnosis: {event.diagnosis}. </span>}
            {event.notes && event.notes.slice(0, 120)}
            {event.notes && event.notes.length > 120 && "…"}
          </p>
        )}

        {event.type === "payment" && event.amountInr !== undefined && (
          <p className="mt-1 text-xs font-semibold">
            ₹{event.amountInr.toFixed(2)}
            {event.receiptNumber && <span className="ml-2 text-muted-foreground font-normal">· {event.receiptNumber}</span>}
          </p>
        )}

        {event.type === "invoice" && event.totalAmount !== undefined && (
          <p className="mt-1 text-xs font-semibold">
            {money(event.totalAmount)}
            {event.invoiceType && <span className="ml-2 text-muted-foreground font-normal">· {event.invoiceType}</span>}
          </p>
        )}

        {event.type === "lab_result" && event.resultFileUrl && (
          <a href={event.resultFileUrl} target="_blank" rel="noopener noreferrer"
            className="mt-1.5 flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            <FileText className="h-3.5 w-3.5" /> View report
          </a>
        )}

        {event.type === "medical_record" && event.fileUrl && (
          <a href={event.fileUrl} target="_blank" rel="noopener noreferrer"
            className="mt-1.5 flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            <FileText className="h-3.5 w-3.5" /> View document
          </a>
        )}

        {event.type === "vitals" && event.raw && (() => {
          const r = event.raw as Record<string, number | undefined>;
          const bits: string[] = [];
          if (r.bloodPressureSystolic && r.bloodPressureDiastolic)
            bits.push(`BP ${r.bloodPressureSystolic}/${r.bloodPressureDiastolic} mmHg`);
          if (r.heartRate)         bits.push(`HR ${r.heartRate} bpm`);
          if (r.temperature)       bits.push(`Temp ${r.temperature}°C`);
          if (r.oxygenSaturation)  bits.push(`SpO₂ ${r.oxygenSaturation}%`);
          if (r.bloodGlucose)      bits.push(`Glucose ${r.bloodGlucose} mg/dL`);
          return bits.length > 0 ? (
            <p className="mt-1 text-xs text-muted-foreground">{bits.join(" · ")}</p>
          ) : null;
        })()}
      </Card>
    </div>
  );
}

// ── Summary stat cards ────────────────────────────────────────────────────────

interface SummaryBundle {
  appointmentCount: number;
  prescriptionCount: number;
  labOrderCount: number;
  pendingBills: number;
}

function SummaryCards({ data }: { data: SummaryBundle }) {
  const cards = [
    { label: "Total appointments", value: data.appointmentCount, icon: CalendarDays, to: "/app/patient/history", accent: "navy" as const },
    { label: "Prescriptions",      value: data.prescriptionCount, icon: Pill,         to: "/app/patient/records", accent: "teal" as const },
    { label: "Lab tests",           value: data.labOrderCount,     icon: FlaskConical, to: "/app/patient/records", accent: "navy" as const },
    { label: "Pending bills",       value: data.pendingBills,      icon: Receipt,      to: "/app/patient/bills",   accent: data.pendingBills > 0 ? "teal" as const : "navy" as const },
  ];
  return (
    <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(c => (
        <StaggerItem key={c.label}>
          <Link to={c.to}>
            <Card className={`group overflow-hidden border p-5 transition-all hover:-translate-y-0.5 hover:shadow-card-hover ${c.accent === "teal" ? "border-teal-200 bg-teal-50/50" : "border-border"}`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{c.label}</p>
                  <p className="mt-2 text-3xl font-bold">{c.value}</p>
                </div>
                <div className={`rounded-xl p-2.5 ${c.accent === "teal" ? "bg-secondary/10 text-secondary" : "bg-primary/10 text-primary"}`}>
                  <c.icon className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-2 flex items-center gap-1 text-xs font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
                View <ArrowRight className="h-3 w-3" />
              </div>
            </Card>
          </Link>
        </StaggerItem>
      ))}
    </Stagger>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function PatientMedicalHistory() {
  const [filter, setFilter] = useState<FilterType>("all");
  const [page, setPage] = useState(1);

  const timelineParams: Record<string, unknown> = { limit: 30, page };
  if (filter !== "all") timelineParams.types = filter;

  const { data: timeline, loading: tlLoading, error: tlError, refetch } = useApi(
    () => timelineService.list(timelineParams),
    [filter, page]
  );

  // Summary stats — these use the existing endpoints, returning real counts.
  const { data: appts } = useApi(
    () => appointmentsService.list({ limit: 1 }), []
  );
  const { data: rxs } = useApi(
    () => prescriptionsService.list({ limit: 1 }), []
  );
  const { data: labs } = useApi(
    () => labService.listOrders({ limit: 1 }), []
  );
  const { data: invoices } = useApi(
    () => invoicesService.list({ status: "pending", limit: 1 }), []
  );

  const summary: SummaryBundle = {
    appointmentCount:  appts?.total  ?? 0,
    prescriptionCount: rxs?.total    ?? 0,
    labOrderCount:     labs?.total   ?? 0,
    pendingBills:      invoices?.total ?? 0,
  };

  const events = timeline?.items ?? [];

  return (
    <div className="space-y-8">
      <FadeIn>
        <PageHeader
          title="Medical History"
          description="Your complete health journey — appointments, consultations, prescriptions, lab tests, documents and payments, all in one place."
          actions={
            <div className="flex gap-2">
              <Button asChild variant="outline" size="sm">
                <Link to="/app/patient/health-analytics">
                  <Activity className="h-3.5 w-3.5" /> Health Charts
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link to="/app/patient/records">
                  <FileText className="h-3.5 w-3.5" /> Documents
                </Link>
              </Button>
            </div>
          }
        />
      </FadeIn>

      {/* Summary stats */}
      <SummaryCards data={summary} />

      {/* Filter tabs */}
      <FadeIn>
        <div className="flex flex-wrap gap-2">
          {FILTER_TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => { setFilter(tab.key); setPage(1); }}
              className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${
                filter === tab.key
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:bg-muted/50"
              }`}
            >
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          ))}
        </div>
      </FadeIn>

      {/* Timeline */}
      {tlLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
        </div>
      ) : tlError ? (
        <ErrorState message={tlError} onRetry={refetch} />
      ) : events.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={filter === "all" ? "No medical records yet" : `No ${filter.replace(/_/g, " ")} records yet`}
          description="Your medical history will appear here as you use Medicure AI — book an appointment, submit symptoms, or receive a prescription to get started."
        />
      ) : (
        <div>
          <div className="pl-1">
            {events.map(event => (
              <TimelineCard key={`${event.type}-${event.id}`} event={event} />
            ))}
          </div>

          {/* Pagination */}
          {timeline && timeline.pages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-3">
              <Button
                variant="outline" size="sm"
                disabled={page <= 1}
                onClick={() => setPage(p => p - 1)}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page} of {timeline.pages}
              </span>
              <Button
                variant="outline" size="sm"
                disabled={page >= timeline.pages}
                onClick={() => setPage(p => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Quick access links */}
      <FadeIn>
        <Card className="p-5">
          <h3 className="mb-4 text-sm font-semibold">Quick access</h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: "Book Appointment",   to: "/app/patient/book",             icon: CalendarDays },
              { label: "AI Symptom Analysis", to: "/app/patient/ai-upload",        icon: Sparkles },
              { label: "Medical Documents",  to: "/app/patient/records",           icon: FileText },
              { label: "Bills & Payments",   to: "/app/patient/bills",             icon: Receipt },
              { label: "My Consents",        to: "/app/patient/consents",          icon: ShieldCheck },
              { label: "Health Charts",      to: "/app/patient/health-analytics",  icon: Activity },
            ].map(item => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-muted group"
              >
                <item.icon className="h-4 w-4 shrink-0 text-primary" />
                <span className="flex-1 text-sm font-medium">{item.label}</span>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/0 transition-opacity group-hover:text-muted-foreground/70" />
              </Link>
            ))}
          </div>
        </Card>
      </FadeIn>
    </div>
  );
}
