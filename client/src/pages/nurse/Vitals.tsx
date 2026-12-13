import { HeartPulse } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card } from "@/components/ui/card";
import { useApi } from "@/hooks/useApi";
import { appointmentsService } from "@/services/resources";
import { nameOf } from "@/lib/format";
import type { Appointment } from "@/types";

export default function Vitals() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const { data, loading, error, refetch } = useApi(() => appointmentsService.list({ limit: 100 }), []);

  if (loading) return <div className="space-y-6"><PageHeader title="Vitals" /><SectionLoader lines={4} /></div>;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const todays = (data?.items ?? []).filter(a => String(a.slot.date).slice(0,10) === todayStr);

  return (
    <div className="space-y-6">
      <PageHeader title="Vitals" description="Record patient vitals for today's appointments." />
      {todays.length === 0
        ? <EmptyState icon={HeartPulse} title="No patients today" description="Vitals entry will be available once patients arrive." />
        : <div className="space-y-3">
            {todays.map((a: Appointment) => (
              <Card key={a._id} className="p-4">
                <p className="font-semibold mb-3">{nameOf(a.patientId)}</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {["Temperature", "Blood Pressure", "Pulse", "SpO₂"].map(label => (
                    <div key={label} className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">{label}</label>
                      <input className="input-base" placeholder="—" />
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>}
    </div>
  );
}
