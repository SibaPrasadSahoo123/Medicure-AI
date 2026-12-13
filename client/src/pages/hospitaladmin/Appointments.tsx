import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Button } from "@/components/ui/button";
import { AppointmentStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { appointmentsService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { nameOf } from "@/lib/format";
import type { Appointment } from "@/types";

export default function Appointments() {
  const [acting, setActing] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const { data, loading, error, refetch } = useApi(() => appointmentsService.list({ limit: 200 }), []);

  const setStatus = async (id: string, status: string) => {
    setActing(id);
    try { await appointmentsService.updateStatus(id, status); toast.success(`Marked ${status}`); refetch(); }
    catch (e) { toast.error(apiErrorMessage(e, "Failed")); }
    finally { setActing(null); }
  };

  if (loading) return <div className="space-y-6"><PageHeader title="Appointments" /><SectionLoader lines={4} /></div>;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const statuses = ["all", "pending", "confirmed", "in_consultation", "completed", "cancelled"];
  const appts = (data?.items ?? []).filter(a => statusFilter === "all" || a.status === statusFilter);

  const columns: Column<Appointment>[] = [
    { key: "patient", header: "Patient", render: r => nameOf(r.patientId) },
    { key: "doctor", header: "Doctor", render: r => nameOf(r.doctorId) },
    { key: "date", header: "Date · Time", render: r => `${r.slot.date.slice(0,10)} · ${r.slot.startTime}` },
    { key: "status", header: "Status", render: r => <AppointmentStatusBadge status={r.status} /> },
    { key: "actions", header: "", className: "text-right", render: r =>
      r.status === "pending"
        ? <Button size="sm" disabled={acting === r._id} onClick={() => setStatus(r._id, "confirmed")}>Confirm</Button>
        : <span className="text-xs text-muted-foreground">—</span>
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Appointments" description={`${data?.total ?? 0} total`} />
      <div className="flex flex-wrap gap-2">
        {statuses.map(s => (
          <Button key={s} size="sm" variant={statusFilter === s ? "default" : "outline"}
            onClick={() => setStatusFilter(s)} className="capitalize text-xs">{s.replace("_"," ")}</Button>
        ))}
      </div>
      {appts.length === 0
        ? <EmptyState icon={CalendarDays} title="No appointments" description="No appointments match this filter." />
        : <DataTable columns={columns} data={appts} empty="No appointments." />}
    </div>
  );
}
