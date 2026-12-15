import { Link } from "react-router-dom";
import {
  CalendarCheck, CalendarX, CheckCircle2,
  Clock, FileText, FlaskConical,
  Plus, TrendingUp, AlertCircle,
} from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { AppointmentStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import {
  appointmentsService,
  prescriptionsService,
  labService,
} from "@/services/resources";
import { nameOf, formatDate } from "@/lib/format";
import type { Appointment, LabOrder, ListResponse, Prescription } from "@/types";

interface HistoryBundle {
  appointments: ListResponse<Appointment>;
  prescriptions: ListResponse<Prescription>;
  labOrders: ListResponse<LabOrder>;
}

export default function PatientHistory() {
  const { data, loading, error, refetch } = useApi<HistoryBundle>(async () => {
    const [appointments, prescriptions, labOrders] = await Promise.all([
      appointmentsService.list({ limit: 100 }),
      prescriptionsService.list({ limit: 100 }),
      labService.listOrders({ limit: 100 }),
    ]);
    return { appointments, prescriptions, labOrders };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="My History" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}
      </div>
    );
  }

  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const appts   = data?.appointments.items  ?? [];
  const rxs     = data?.prescriptions.items ?? [];
  const labs    = data?.labOrders.items     ?? [];

  const completed = appts.filter(a => a.status === "completed");
  const upcoming  = appts.filter(a => ["pending", "confirmed"].includes(a.status));
  const cancelled = appts.filter(a => ["cancelled", "no_show"].includes(a.status));

  const summaryStats = [
    { icon: CalendarCheck, label: "Total Appointments",  value: appts.length,     color: "text-primary   bg-primary/10"   },
    { icon: CheckCircle2,  label: "Completed",           value: completed.length, color: "text-emerald-600 bg-emerald-50" },
    { icon: FileText,      label: "Prescriptions",       value: rxs.length,       color: "text-purple-600  bg-purple-50"  },
    { icon: FlaskConical,  label: "Lab Tests",           value: labs.length,      color: "text-blue-600    bg-blue-50"    },
  ];

  const hasData = appts.length > 0 || rxs.length > 0 || labs.length > 0;

  return (
    <div className="space-y-8">
      <PageHeader
        title="My Health History"
        description="Your complete appointment, prescription and lab test history."
        actions={
          <Button asChild>
            <Link to="/app/patient/book">
              <Plus className="h-4 w-4" /> Book Appointment
            </Link>
          </Button>
        }
      />

      {/* Stats strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {summaryStats.map(stat => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="flex items-center gap-3 p-4 transition-shadow hover:shadow-sm">
              <div className={`rounded-xl p-2.5 ${stat.color}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xl font-bold">{stat.value}</p>
                <p className="text-xs text-muted-foreground leading-tight">{stat.label}</p>
              </div>
            </Card>
          );
        })}
      </div>

      {!hasData ? (
        <EmptyState
          icon={CalendarCheck}
          title="No history yet"
          description="Your appointment, prescription and lab history will appear here."
          action={
            <Button asChild>
              <Link to="/app/patient/book">Book your first appointment</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Left col: Appointments timeline */}
          <div className="lg:col-span-2 space-y-6">

            {upcoming.length > 0 && (
              <HistorySection title="Upcoming Appointments" icon={Clock} accent="blue" count={upcoming.length}>
                {upcoming.map(a => <AppointmentItem key={a._id} appt={a} />)}
              </HistorySection>
            )}

            {completed.length > 0 && (
              <HistorySection title="Completed" icon={CheckCircle2} accent="green" count={completed.length}>
                {completed.map(a => <AppointmentItem key={a._id} appt={a} />)}
              </HistorySection>
            )}

            {cancelled.length > 0 && (
              <HistorySection title="Cancelled / No-show" icon={CalendarX} accent="red" count={cancelled.length}>
                {cancelled.map(a => <AppointmentItem key={a._id} appt={a} />)}
              </HistorySection>
            )}
          </div>

          {/* Right col: Prescriptions + Lab tests */}
          <div className="space-y-6">
            {rxs.length > 0 && (
              <HistorySection title="Prescriptions" icon={FileText} accent="purple" count={rxs.length}>
                {rxs.map(rx => (
                  <div key={rx._id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="rounded-lg bg-purple-50 p-2 text-purple-600 shrink-0">
                        <FileText className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          Rx #{rx._id.slice(-6).toUpperCase()}
                        </p>
                        <p className="text-xs text-muted-foreground">{formatDate(rx.createdAt)}</p>
                      </div>
                    </div>
                    <Badge variant={
                      rx.status === "dispensed" ? "success"
                      : rx.status === "approved" ? "default"
                      : "warning"
                    } className="shrink-0 capitalize">
                      {rx.status}
                    </Badge>
                  </div>
                ))}
              </HistorySection>
            )}

            {labs.length > 0 && (
              <HistorySection title="Lab Tests" icon={FlaskConical} accent="cyan" count={labs.length}>
                {labs.map(lab => (
                  <div key={lab._id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="rounded-lg bg-blue-50 p-2 text-blue-600 shrink-0">
                        <FlaskConical className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{lab.testName}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(lab.createdAt)}</p>
                      </div>
                    </div>
                    <Badge variant={
                      lab.status === "verified" || lab.status === "completed" ? "success"
                      : lab.status === "in_progress" ? "secondary"
                      : "warning"
                    } className="shrink-0 capitalize">
                      {lab.status.replace("_", " ")}
                    </Badge>
                  </div>
                ))}
              </HistorySection>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Section wrapper ───────────────────────────────────────────────────────────

const SECTION_ACCENT: Record<string, { bg: string; text: string; iconBg: string }> = {
  blue:   { bg: "bg-blue-500",   text: "text-blue-600",   iconBg: "bg-blue-50"   },
  green:  { bg: "bg-emerald-500",text: "text-emerald-600",iconBg: "bg-emerald-50"},
  red:    { bg: "bg-red-400",    text: "text-red-600",    iconBg: "bg-red-50"    },
  purple: { bg: "bg-purple-500", text: "text-purple-600", iconBg: "bg-purple-50" },
  cyan:   { bg: "bg-cyan-500",   text: "text-cyan-600",   iconBg: "bg-cyan-50"   },
};

function HistorySection({
  title, icon: Icon, accent, count, children,
}: {
  title: string;
  icon: React.ElementType;
  accent: string;
  count: number;
  children: React.ReactNode;
}) {
  const st = SECTION_ACCENT[accent] ?? SECTION_ACCENT.blue;
  return (
    <div>
      <div className="mb-3 flex items-center gap-2.5">
        <div className={`rounded-lg ${st.iconBg} p-1.5`}>
          <Icon className={`h-4 w-4 ${st.text}`} />
        </div>
        <h2 className="text-sm font-semibold">{title}</h2>
        <span className={`ml-auto rounded-full ${st.bg} px-2 py-0.5 text-[10px] font-bold text-white`}>
          {count}
        </span>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

// ── Appointment item ──────────────────────────────────────────────────────────

function AppointmentItem({ appt }: { appt: Appointment }) {
  const doctor  = nameOf(appt.doctorId);
  const dateStr = String(appt.slot?.date ?? "").slice(0, 10);

  const statusIconMap: Record<string, React.ElementType> = {
    pending:         Clock,
    confirmed:       TrendingUp,
    in_consultation: TrendingUp,
    completed:       CheckCircle2,
    cancelled:       AlertCircle,
    no_show:         AlertCircle,
  };
  const StatusIcon = statusIconMap[appt.status] ?? Clock;

  return (
    <div className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3 transition-shadow hover:shadow-sm">
      <div className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10 text-primary">
        <span className="text-[9px] font-bold uppercase leading-none">
          {dateStr ? new Date(dateStr).toLocaleString("default", { month: "short" }) : "—"}
        </span>
        <span className="text-sm font-extrabold leading-none">
          {dateStr ? new Date(dateStr).getDate() : "—"}
        </span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-sm font-medium truncate">{doctor}</p>
          <AppointmentStatusBadge status={appt.status} />
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {dateStr} · {appt.slot?.startTime ?? "—"}
        </p>
        {appt.reason && (
          <p className="mt-0.5 truncate text-xs italic text-muted-foreground">"{appt.reason}"</p>
        )}
      </div>
      <StatusIcon className={`mt-0.5 h-4 w-4 shrink-0 ${
        appt.status === "completed" ? "text-emerald-500"
        : appt.status === "confirmed" ? "text-blue-500"
        : appt.status === "cancelled" ? "text-red-400"
        : "text-amber-500"
      }`} />
    </div>
  );
}
