import { History } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { LabStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { labService } from "@/services/resources";
import { formatDate } from "@/lib/format";
import type { LabOrder } from "@/types";

export default function LabHistory() {
  const { data, loading, error, refetch } = useApi(() => labService.listOrders({ limit: 100 }), []);

  if (loading) return <div className="space-y-6"><PageHeader title="History" /><SectionLoader lines={4} /></div>;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const done = (data?.items ?? []).filter(o => ["completed", "verified"].includes(o.status));

  const columns: Column<LabOrder>[] = [
    { key: "id", header: "ID", render: r => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span> },
    { key: "test", header: "Test", render: r => r.testName },
    { key: "date", header: "Date", render: r => formatDate(r.createdAt) },
    { key: "status", header: "Status", render: r => <LabStatusBadge status={r.status} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="History" description={`${done.length} completed tests`} />
      {done.length === 0
        ? <EmptyState icon={History} title="No completed tests" description="Completed and verified tests appear here." />
        : <DataTable columns={columns} data={done} empty="No history." />}
    </div>
  );
}
