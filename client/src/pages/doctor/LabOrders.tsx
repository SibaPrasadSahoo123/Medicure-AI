import { FlaskConical } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Badge } from "@/components/ui/badge";
import { LabStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { labService } from "@/services/resources";
import { formatDate } from "@/lib/format";
import type { LabOrder } from "@/types";

export default function LabOrders() {
  const { data, loading, error, refetch } = useApi(() => labService.listOrders({ limit: 100 }), []);

  if (loading) return <div className="space-y-6"><PageHeader title="Lab Orders" /><SectionLoader lines={4} /></div>;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const columns: Column<LabOrder>[] = [
    { key: "id", header: "ID", render: r => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span> },
    { key: "test", header: "Test", render: r => r.testName },
    { key: "priority", header: "Priority", render: r => r.priority
      ? <Badge variant={r.priority === "urgent" ? "danger" : "outline"} className="capitalize">{r.priority}</Badge>
      : <span>—</span>
    },
    { key: "date", header: "Ordered", render: r => formatDate(r.createdAt) },
    { key: "status", header: "Status", render: r => <LabStatusBadge status={r.status} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Lab Orders" description={`${data?.total ?? 0} orders`} />
      {(data?.items ?? []).length === 0
        ? <EmptyState icon={FlaskConical} title="No lab orders" description="No lab orders placed yet." />
        : <DataTable columns={columns} data={data!.items} empty="No orders." />}
    </div>
  );
}
