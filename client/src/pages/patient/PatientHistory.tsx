import { Link } from "react-router-dom";
import {
  CalendarCheck, CalendarX, CheckCircle2,
  Clock, FileText, FlaskConical, Stethoscope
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

  if (loading) return (
    <div className="space-y-6">
      <PageHeader title="My History" />
      {[1,2,3].map(i => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
    </div>
  );

  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const appts = data?.appointments.items ?? [];
  const rxs = data?.prescriptions.items ?? [];
  const labs = data?.labOrders.items ?? [];

  const completed = appts.filter(a => a.status === "completed");
  const upcoming = appts.filter(a => ["pending", "confirmed"].includes(a.status));
  const cancelled = appts.filter(a => ["cancelled", "no_show"].includes(a.status));

  return (
    <div className="space-y-8">
      <PageHeader
        title="My History"
        description="Your complete appointment, prescription and lab test history."
        actions={
          <Button asChild><Link to="/app/patient/book"><CalendarCheck className="h-4 w-4" /> Book New</Link></Button>
        }
      />

      {/* Stats strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { icon: CalendarCheck, label: "Total Appointments", value: appts.length, color: "text-primary bg-primary/10" },
          { icon: CheckCircle2,  label: "Completed",          value: completed.length, color: "text-emerald-600 bg-emerald-50" },
          { icon: FileText,      label: "Prescriptions",      value: rxs.length,  color: "text-purple-600 bg-purple-50" },
          { icon: FlaskConical,  label: "Lab Tests",          value: labs.length, color: "text-blue-600 bg-blue-50" },
        ].map(stat => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="p-4 flex items-center gap-3">
              <div className={`rounded-xl p-2.5 ${stat.color}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xl font-bold">{stat.value}</p>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
              </div>
            </Card>
          );
        })}
      </div>

      {appts.length === 0 && rxs.length === 0 && labs.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No history yet"
          description="Your appointment, prescription and lab history will appear here."
          action={<Button asChild><Link to="/app/patient/book">Book your first appointment</Link></Button>}
        />
      ) : (
        <div className="space-y-8">

          {/* Upcoming */}
          {upcoming.length > 0 && (
            <Section title="Upcoming Appointments" icon={Clock}>
              {upcoming.map(a => <AppointmentRow key={a._id} appt={a} />)}
            </Section>
          )}

          {/* Completed appointments */}
          {completed.length > 0 && (
            <Section title="Completed Appointments" icon={CheckCircle2}>
              {completed.map(a => <AppointmentRow key={a._id} appt={a} />)}
            </Section>
          )}

          {/* Prescriptions */}
          {rxs.length > 0 && (
            <Section title="Prescriptions" icon={FileText}>
              {rxs.map(rx => (
                <Card key={rx._id} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-purple-50 p-2 text-purple-600">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Prescription #{rx._id.slice(-6).toUpperCase()}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(rx.createdAt)}</p>
                    </div>
                  </div>
                  <Badge variant={
                    rx.status === "dispensed" ? "success"
                    : rx.status === "approved" ? "default"
                    : "warning"
                  }>
                    {rx.status}
                  </Badge>
                </Card>
              ))}
            </Section>
          )}

          {/* Lab orders */}
          {labs.length > 0 && (
            <Section title="Lab Tests" icon={FlaskConical}>
              {labs.map(lab => (
                <Card key={lab._id} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                      <FlaskConical className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{lab.testName}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(lab.createdAt)}</p>
                    </div>
                  </div>
                  <Badge variant={
                    lab.status === "verified" || lab.status === "completed" ? "success"
                    : lab.status === "in_progress" ? "secondary"
                    : "warning"
                  }>
                    {lab.status.replace("_", " ")}
                  </Badge>
                </Card>
              ))}
            </Section>
          )}

          {/* Cancelled */}
          {cancelled.length > 0 && (
            <Section title="Cancelled / No-show" icon={CalendarX}>
              {cancelled.map(a => <AppointmentRow key={a._id} appt={a} />)}
            </Section>
          )}
        </div>
      )}
    </div>
  );
}

function Section({ title, icon: Icon, children }: { title: string; icon: typeof CalendarCheck; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <Icon className="h-4 w-4 text-secondary" />
        <h2 className="text-base font-semibold">{title}</h2>
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function AppointmentRow({ appt }: { appt: Appointment }) {
  const doctorName = nameOf(appt.doctorId);
  const slotDate = typeof appt.slot?.date === "string"
    ? appt.slot.date.slice(0, 10)
    : new Date(appt.slot?.date).toISOString().slice(0, 10);

  return (
    <Card className="p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-primary/10 p-2 text-primary">
            <Stethoscope className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-medium">{doctorName}</p>
            <p className="text-xs text-muted-foreground">
              {slotDate} at {appt.slot?.startTime}
            </p>
            {appt.reason && (
              <p className="text-xs text-muted-foreground italic">"{appt.reason}"</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <AppointmentStatusBadge status={appt.status} />
        </div>
      </div>
    </Card>
  );
}
