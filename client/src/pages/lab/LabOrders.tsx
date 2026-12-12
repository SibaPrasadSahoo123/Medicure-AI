import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LabStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { labService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { formatDate } from "@/lib/format";
import type { LabOrder } from "@/types";

const NEXT: Record<string, string | null> = {
  ordered: "received", received: "in_progress", in_progress: "completed", completed: null,
};

export default function LabOrders() {
  const [acting, setActing] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const { data, loading, error, refetch } = useApi(() => labService.listOrders({ limit: 100 }), []);

  const advance = async (id: string, current: string) => {
    const next = NEXT[current];
    if (!next) return;
    setActing(id);
    try { await labService.updateOrderStatus(id, next); toast.success(`Marked ${next.replace("_"," ")}`); refetch(); }
    catch (e) { toast.error(apiErrorMessage(e, "Failed")); }
    finally { setActing(null); }
  };

  if (loading) return <div className="space-y-6"><PageHeader title="Test Orders" /><SectionLoader lines={4} /></div>;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const statuses = ["all", "ordered", "received", "in_progress", "completed", "verified"];
  const orders = (data?.items ?? []).filter(o => statusFilter === "all" || o.status === statusFilter);

  const columns: Column<LabOrder>[] = [
    { key: "id", header: "ID", render: r => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span> },
    { key: "test", header: "Test", render: r => r.testName },
    { key: "priority", header: "Priority", render: r => r.priority
      ? <Badge variant={r.priority === "urgent" ? "danger" : "outline"} className="capitalize">{r.priority}</Badge>
      : <span>—</span>
    },
    { key: "date", header: "Ordered", render: r => formatDate(r.createdAt) },
    { key: "status", header: "Status", render: r => <LabStatusBadge status={r.status} /> },
    { key: "actions", header: "", className: "text-right", render: r =>
      NEXT[r.status]
        ? <Button size="sm" disabled={acting === r._id} onClick={() => advance(r._id, r.status)}>
            Mark {NEXT[r.status]!.replace("_"," ")}
          </Button>
        : <span className="text-xs text-muted-foreground">Done</span>
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Test Orders" description={`${data?.total ?? 0} total`} />
      <div className="flex flex-wrap gap-2">
        {statuses.map(s => (
          <Button key={s} size="sm" variant={statusFilter === s ? "default" : "outline"}
            onClick={() => setStatusFilter(s)} className="capitalize text-xs">{s.replace("_"," ")}</Button>
        ))}
      </div>
      {orders.length === 0
        ? <EmptyState icon={FlaskConical} title="No orders" description="No test orders match this filter." />
        : <DataTable columns={columns} data={orders} empty="No orders." />}
    </div>
  );
}
