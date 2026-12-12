import { useState } from "react";
import { ListChecks } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AppointmentStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { appointmentsService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { nameOf } from "@/lib/format";
import type { Appointment } from "@/types";

const NEXT: Record<string, { label: string; next: string } | null> = {
  pending: { label: "Confirm", next: "confirmed" },
  confirmed: { label: "Start", next: "in_consultation" },
  in_consultation: { label: "Complete", next: "completed" },
};

export default function Queue() {
  const [acting, setActing] = useState<string | null>(null);
  const todayStr = new Date().toISOString().slice(0, 10);
  const { data, loading, error, refetch } = useApi(
    () => appointmentsService.list({ limit: 100 }), []
  );

  const setStatus = async (id: string, status: string) => {
    setActing(id);
    try { await appointmentsService.updateStatus(id, status); toast.success(`Marked ${status.replace("_"," ")}`); refetch(); }
    catch (e) { toast.error(apiErrorMessage(e, "Failed")); }
    finally { setActing(null); }
  };

  if (loading) return <div className="space-y-6"><PageHeader title="Today's Queue" /><SectionLoader lines={4} /></div>;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const todays = (data?.items ?? []).filter(a =>
    String(a.slot.date).slice(0,10) === todayStr &&
    !["completed","cancelled","no_show"].includes(a.status)
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Today's Queue" description={`${todays.length} active appointments today`} />
      {todays.length === 0
        ? <EmptyState icon={ListChecks} title="Queue clear" description="No active appointments for today." />
        : <div className="space-y-3">
            {todays.map((a: Appointment) => {
              const action = NEXT[a.status];
              return (
                <Card key={a._id} className="p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-semibold">{nameOf(a.patientId)}</p>
                      <p className="text-sm text-muted-foreground">{a.slot.startTime} – {a.slot.endTime}</p>
                      {a.reason && <p className="text-xs text-muted-foreground italic mt-0.5">"{a.reason}"</p>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <AppointmentStatusBadge status={a.status} />
                      {action && (
                        <Button size="sm" disabled={acting === a._id}
                          onClick={() => setStatus(a._id, action.next)}>
                          {acting === a._id ? "…" : action.label}
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>}
    </div>
  );
}
