import { Pill } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { PrescriptionStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { prescriptionsService } from "@/services/resources";
import { formatDate, nameOf } from "@/lib/format";
import type { Prescription } from "@/types";

export default function MedicationRounds() {
  const { data, loading, error, refetch } = useApi(
    () => prescriptionsService.list({ limit: 100 }),
    []
  );

  if (loading) return <div className="space-y-6"><PageHeader title="Medication Rounds" /><SectionLoader lines={4} /></div>;
  if (error)   return <ErrorState message={error} onRetry={refetch} />;

  // Show active (not dispensed) prescriptions relevant to ward nursing
  const active = (data?.items ?? []).filter(rx =>
    ["created", "approved", "partial"].includes(rx.status)
  );

  const columns: Column<Prescription>[] = [
    {
      key: "id",
      header: "Rx ID",
      render: r => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span>,
    },
    {
      key: "patient",
      header: "Patient",
      render: r => <span className="font-medium">{nameOf(r.patientId)}</span>,
    },
    {
      key: "doctor",
      header: "Doctor",
      render: r => <span className="text-sm text-muted-foreground">{nameOf(r.doctorId)}</span>,
    },
    {
      key: "date",
      header: "Prescribed",
      render: r => formatDate(r.createdAt),
    },
    {
      key: "status",
      header: "Status",
      render: r => <PrescriptionStatusBadge status={r.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Medication Rounds"
        description={`${active.length} active prescription${active.length !== 1 ? "s" : ""} for ward patients.`}
      />
      {active.length === 0 ? (
        <EmptyState
          icon={Pill}
          title="No active prescriptions"
          description="No prescriptions currently awaiting administration."
        />
      ) : (
        <DataTable columns={columns} data={active} empty="No active prescriptions." />
      )}
    </div>
  );
}
