import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  FlaskConical,
  HeartPulse,
  ListChecks,
  Stethoscope,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader }              from "@/components/shared/PageHeader";
import { StatCard }                from "@/components/shared/StatCard";
import { StatGridLoader, SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState }              from "@/components/shared/ErrorState";
import { Card }                    from "@/components/ui/card";
import { Button }                  from "@/components/ui/button";
import { Badge }                   from "@/components/ui/badge";
import {
  AppointmentStatusBadge,
  PrescriptionStatusBadge,
  LabStatusBadge,
} from "@/components/shared/StatusBadge";
import { useApi }              from "@/hooks/useApi";
import { doctorsService, appointmentsService, prescriptionsService } from "@/services/resources";
import { apiErrorMessage }     from "@/services/api";
import { formatDate, nameOf }  from "@/lib/format";
import type {
  Appointment,
  DoctorDashboardBundle,
  DoctorSchedule,
  LabResult,
  Prescription,
} from "@/types";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const QUEUE_ACTION: Record<string, { label: string; next: string }> = {
  pending:         { label: "Confirm",  next: "confirmed" },
  confirmed:       { label: "Start",    next: "in_consultation" },
  in_consultation: { label: "Complete", next: "completed" },
};

export default function DoctorDashboard() {
  const [acting, setActing] = useState<string | null>(null);

  const { data, loading, error, refetch } = useApi<DoctorDashboardBundle>(
    () => doctorsService.getDashboard(),
    []
  );

  const advanceStatus = async (apptId: string, next: string) => {
    setActing(apptId);
    try {
      await appointmentsService.updateStatus(apptId, next);
      toast.success(`Marked ${next.replace(/_/g, " ")}`);
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Action failed"));
    } finally {
      setActing(null);
    }
  };

  const approveRx = async (rxId: string) => {
    setActing(rxId);
    try {
      await prescriptionsService.approve(rxId);
      toast.success("Prescription approved");
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Approval failed"));
    } finally {
      setActing(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Doctor Workspace" />
        <StatGridLoader />
        <SectionLoader lines={5} />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={refetch} />;
  }

  if (!data) {
    return <ErrorState message="No data returned from server" onRetry={refetch} />;
  }

  // Safe destructuring with fallbacks so nothing ever crashes
  const stats               = data.stats                ?? {};
  const todayQueue          = data.todayQueue           ?? [];
  const upcomingAppointments = data.upcomingAppointments ?? [];
  const pendingRx           = data.pendingRx            ?? [];
  const pendingLabResults   = data.pendingLabResults    ?? [];
  const recentConsultations = data.recentConsultations  ?? [];
  const weekSchedule        = data.weekSchedule         ?? [];

  const waiting    = todayQueue.filter((a: Appointment) => ["pending","confirmed"].includes(a.status));
  const inProgress = todayQueue.filter((a: Appointment) => a.status === "in_consultation");
  const doneToday  = todayQueue.filter((a: Appointment) => a.status === "completed");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Doctor Workspace"
        description={new Date().toLocaleDateString("en-IN", {
          weekday: "long", day: "numeric", month: "long",
        })}
        actions={
          <Button asChild size="sm">
            <Link to="/app/doctor/queue">
              <ListChecks className="h-4 w-4 mr-1.5" /> Full Queue
            </Link>
          </Button>
        }
      />

      {/* Stat cards — row 1 */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Today's Patients"   value={String(stats.todayTotal    ?? 0)} icon={Users}        accent="navy" />
        <StatCard label="Waiting Now"         value={String(stats.waitingNow    ?? 0)} icon={Clock}        accent="teal" />
        <StatCard label="Completed Today"     value={String(stats.completedToday ?? 0)} icon={CheckCircle2} accent="navy" />
        <StatCard label="Total Patients Seen" value={String(stats.totalPatients ?? 0)} icon={HeartPulse}   accent="teal" />
      </div>

      {/* Stat cards — row 2 */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Pending Rx Approvals"  value={String(stats.pendingRxCount  ?? 0)} icon={ClipboardList} accent="teal" />
        <StatCard label="Lab Results to Review" value={String(stats.pendingLabCount ?? 0)} icon={FlaskConical}  accent="navy" />
        <StatCard label="Schedule Days / Week"  value={String(stats.weekScheduleDays ?? 0)} icon={CalendarDays}  accent="teal" />
      </div>

      {/* Main grid */}
      <div className="grid gap-6 xl:grid-cols-2">

        {/* TODAY'S QUEUE */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ListChecks className="h-4 w-4 text-secondary" />
              <h2 className="text-base font-semibold">Today's Queue</h2>
              {todayQueue.length > 0 && (
                <Badge variant="secondary" className="text-xs">{todayQueue.length}</Badge>
              )}
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/app/doctor/queue">All <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link>
            </Button>
          </div>

          {todayQueue.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No appointments scheduled for today.
            </p>
          ) : (
            <div className="space-y-4">
              {inProgress.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-secondary">
                    In Consultation ({inProgress.length})
                  </p>
                  <div className="space-y-2">
                    {inProgress.map((a: Appointment) => (
                      <QueueRow key={a._id} appt={a} action={QUEUE_ACTION[a.status]} acting={acting} onAction={advanceStatus} />
                    ))}
                  </div>
                </div>
              )}
              {waiting.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Waiting ({waiting.length})
                  </p>
                  <div className="space-y-2">
                    {waiting.map((a: Appointment) => (
                      <QueueRow key={a._id} appt={a} action={QUEUE_ACTION[a.status]} acting={acting} onAction={advanceStatus} />
                    ))}
                  </div>
                </div>
              )}
              {doneToday.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Completed ({doneToday.length})
                  </p>
                  <div className="space-y-2">
                    {doneToday.map((a: Appointment) => (
                      <QueueRow key={a._id} appt={a} acting={acting} onAction={advanceStatus} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* PENDING Rx */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-secondary" />
              <h2 className="text-base font-semibold">Pending Prescriptions</h2>
              {pendingRx.length > 0 && (
                <Badge variant="warning" className="text-xs">{pendingRx.length}</Badge>
              )}
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/app/doctor/prescriptions">All <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link>
            </Button>
          </div>

          {pendingRx.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No prescriptions awaiting approval.
            </p>
          ) : (
            <div className="space-y-2">
              {pendingRx.map((rx: Prescription) => (
                <div key={rx._id} className="flex items-center justify-between rounded-lg border p-3 gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{nameOf(rx.patientId)}</p>
                    <p className="text-xs text-muted-foreground">Created {formatDate(rx.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <PrescriptionStatusBadge status={rx.status} />
                    <Button size="sm" className="h-7" disabled={acting === rx._id}
                      onClick={() => approveRx(rx._id)}>
                      {acting === rx._id ? "…" : "Approve"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* LAB RESULTS TO REVIEW */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-secondary" />
              <h2 className="text-base font-semibold">Lab Results to Review</h2>
              {pendingLabResults.length > 0 && (
                <Badge variant="warning" className="text-xs">{pendingLabResults.length}</Badge>
              )}
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/app/doctor/lab-orders">All <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link>
            </Button>
          </div>

          {pendingLabResults.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No lab results awaiting review.
            </p>
          ) : (
            <div className="space-y-2">
              {pendingLabResults.map((lr: LabResult) => {
                const order = lr.labOrderId && typeof lr.labOrderId === "object" ? lr.labOrderId : null;
                const testName = order && "testName" in order ? (order as { testName?: string }).testName : "Lab Test";
                const ptObj = order && "patientId" in order ? (order as { patientId?: unknown }).patientId : null;
                const ptName = ptObj && typeof ptObj === "object" && "name" in (ptObj as object)
                  ? (ptObj as { name: string }).name : "Patient";
                return (
                  <div key={lr._id} className="flex items-center justify-between rounded-lg border p-3 gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{testName}</p>
                      <p className="text-xs text-muted-foreground">{ptName} · {formatDate(lr.createdAt)}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <LabStatusBadge status={lr.status} />
                      <Button asChild size="sm" variant="outline" className="h-7">
                        <Link to="/app/doctor/lab-orders">Review</Link>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* UPCOMING APPOINTMENTS */}
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-secondary" />
            <h2 className="text-base font-semibold">Upcoming — Next 7 Days</h2>
          </div>
          {upcomingAppointments.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No upcoming appointments.</p>
          ) : (
            <div className="space-y-2">
              {upcomingAppointments.map((a: Appointment) => (
                <div key={a._id} className="flex items-center justify-between rounded-lg border p-3 gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{nameOf(a.patientId)}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(a.slot.date).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
                      {" · "}{a.slot.startTime}
                    </p>
                    {a.reason && <p className="text-xs italic text-muted-foreground truncate">"{a.reason}"</p>}
                  </div>
                  <AppointmentStatusBadge status={a.status} />
                </div>
              ))}
            </div>
          )}
        </Card>

      </div>

      {/* Bottom row */}
      <div className="grid gap-6 xl:grid-cols-2">

        {/* RECENT CONSULTATIONS */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Stethoscope className="h-4 w-4 text-secondary" />
              <h2 className="text-base font-semibold">Recent Consultations</h2>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/app/doctor/history">All <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link>
            </Button>
          </div>
          {recentConsultations.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No consultations recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {recentConsultations.map((c: { _id: string; patientId: unknown; diagnosis?: string; followUpPlan?: string; endedAt?: string; createdAt?: string }) => (
                <div key={c._id} className="rounded-lg border p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium">{nameOf(c.patientId)}</p>
                    <span className="text-xs text-muted-foreground shrink-0">
                      {formatDate(c.endedAt ?? c.createdAt)}
                    </span>
                  </div>
                  {c.diagnosis && (
                    <p className="text-xs text-muted-foreground line-clamp-1">Dx: {c.diagnosis}</p>
                  )}
                  {c.followUpPlan && (
                    <p className="text-xs text-secondary line-clamp-1">Follow-up: {c.followUpPlan}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* WEEKLY SCHEDULE */}
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-secondary" />
            <h2 className="text-base font-semibold">My Schedule</h2>
          </div>
          {weekSchedule.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No schedule configured. Contact your hospital admin.
            </p>
          ) : (
            <div className="space-y-2">
              {weekSchedule.map((s: DoctorSchedule) => (
                <div key={s._id} className="flex items-center justify-between rounded-lg border px-3 py-2.5">
                  <div className="flex items-center gap-3">
                    <span className={`w-10 text-xs font-semibold ${s.isAvailable ? "text-secondary" : "text-muted-foreground"}`}>
                      {DAY_NAMES[s.dayOfWeek] ?? "—"}
                    </span>
                    <span className="text-sm">{s.startTime} – {s.endTime}</span>
                    {s.slotDurationMin && (
                      <span className="text-xs text-muted-foreground">({s.slotDurationMin} min)</span>
                    )}
                  </div>
                  <Badge variant={s.isAvailable ? "success" : "secondary"} className="text-xs">
                    {s.isAvailable ? "Available" : "Unavailable"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

      </div>
    </div>
  );
}

// ── Queue row ─────────────────────────────────────────────────────────────────

interface QueueRowProps {
  appt: Appointment;
  action?: { label: string; next: string };
  acting: string | null;
  onAction: (id: string, next: string) => void;
}

function QueueRow({ appt: a, action, acting, onAction }: QueueRowProps) {
  return (
    <div className={`flex items-center justify-between rounded-lg border p-3 gap-3 ${
      a.status === "in_consultation" ? "border-secondary/40 bg-secondary/5" : "border-border"
    }`}>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-sm font-semibold truncate">{nameOf(a.patientId)}</p>
          <span className="text-xs text-muted-foreground">{a.slot.startTime}–{a.slot.endTime}</span>
        </div>
        {a.reason && (
          <p className="text-xs italic text-muted-foreground truncate mt-0.5">"{a.reason}"</p>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <AppointmentStatusBadge status={a.status} />
        {action && (
          <Button size="sm" className="h-7" disabled={acting === a._id}
            onClick={() => onAction(a._id, action.next)}>
            {acting === a._id ? "…" : action.label}
          </Button>
        )}
      </div>
    </div>
  );
}
