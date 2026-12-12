import { Users } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card } from "@/components/ui/card";
import { AppointmentStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { appointmentsService } from "@/services/resources";
import { nameOf } from "@/lib/format";
import type { Appointment } from "@/types";

export default function MyPatients() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const { data, loading, error, refetch } = useApi(() => appointmentsService.list({ limit: 100 }), []);

  if (loading) return <div className="space-y-6"><PageHeader title="My Patients" /><SectionLoader lines={4} /></div>;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const todays = (data?.items ?? []).filter(a => String(a.slot.date).slice(0,10) === todayStr);

  return (
    <div className="space-y-6">
      <PageHeader title="My Patients" description={`${todays.length} patients scheduled today`} />
      {todays.length === 0
        ? <EmptyState icon={Users} title="No patients today" description="No appointments scheduled for today." />
        : <div className="space-y-3">
            {todays.map((a: Appointment) => (
              <Card key={a._id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-semibold">{nameOf(a.patientId)}</p>
                  <p className="text-sm text-muted-foreground">Dr. {nameOf(a.doctorId)} · {a.slot.startTime}</p>
                  {a.reason && <p className="text-xs text-muted-foreground italic mt-0.5">"{a.reason}"</p>}
                </div>
                <AppointmentStatusBadge status={a.status} />
              </Card>
            ))}
          </div>}
    </div>
  );
}
