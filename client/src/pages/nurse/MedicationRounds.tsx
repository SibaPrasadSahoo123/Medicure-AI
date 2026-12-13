import { Pill } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { PrescriptionStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { prescriptionsService } from "@/services/resources";
import { formatDate } from "@/lib/format";
import type { Prescription } from "@/types";

export default function MedicationRounds() {
  const { data, loading, error, refetch } = useApi(() => prescriptionsService.list({ limit: 100 }), []);

  if (loading) return <div className="space-y-6"><PageHeader title="Medication Rounds" /><SectionLoader lines={4} /></div>;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const columns: Column<Prescription>[] = [
    { key: "id", header: "Rx ID", render: r => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span> },
    { key: "date", header: "Prescribed", render: r => formatDate(r.createdAt) },
    { key: "status", header: "Status", render: r => <PrescriptionStatusBadge status={r.status} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Medication Rounds" description="Active prescriptions for ward patients." />
      {(data?.items ?? []).length === 0
        ? <EmptyState icon={Pill} title="No active prescriptions" description="No prescriptions to administer." />
        : <DataTable columns={columns} data={data!.items} empty="No prescriptions." />}
    </div>
  );
}
