import { History } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { AppointmentStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { appointmentsService } from "@/services/resources";
import { nameOf } from "@/lib/format";
import type { Appointment } from "@/types";

export default function DoctorHistory() {
  const { data, loading, error, refetch } = useApi(
    () => appointmentsService.list({ limit: 200 }), []
  );

  if (loading) return <div className="space-y-6"><PageHeader title="History" /><SectionLoader lines={4} /></div>;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const past = (data?.items ?? []).filter(a => ["completed","cancelled","no_show"].includes(a.status));

  const columns: Column<Appointment>[] = [
    { key: "patient", header: "Patient", render: r => nameOf(r.patientId) },
    { key: "date", header: "Date", render: r => r.slot.date.slice(0,10) },
    { key: "time", header: "Time", render: r => r.slot.startTime },
    { key: "reason", header: "Reason", render: r => r.reason ?? "—" },
    { key: "status", header: "Status", render: r => <AppointmentStatusBadge status={r.status} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="History" description={`${past.length} past consultations`} />
      {past.length === 0
        ? <EmptyState icon={History} title="No history yet" description="Completed consultations will appear here." />
        : <DataTable columns={columns} data={past} empty="No history." />}
    </div>
  );
}
