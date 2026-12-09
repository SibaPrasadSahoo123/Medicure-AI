import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, FlaskConical } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatGridLoader, SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { StatCard } from "@/components/shared/StatCard";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LabStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { labService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { getIcon } from "@/lib/icons";
import type { LabOrder, LabResult, ListResponse } from "@/types";
import type { Stat } from "@/data/demo";

interface Bundle {
  orders: ListResponse<LabOrder>;
  results: ListResponse<LabResult>;
}

const NEXT_STATUS: Record<string, string | null> = {
  ordered: "received",
  received: "in_progress",
  in_progress: "completed",
  completed: null,
};

export default function LabDashboard() {
  const [acting, setActing] = useState<string | null>(null);
  const { data, loading, error, refetch } = useApi<Bundle>(async () => {
    const [orders, results] = await Promise.all([labService.listOrders({ limit: 100 }), labService.listResults({ limit: 100 })]);
    return { orders, results };
  });

  const advance = async (id: string, current: string) => {
    const next = NEXT_STATUS[current];
    if (!next) return;
    setActing(id);
    try {
      await labService.updateOrderStatus(id, next);
      toast.success(`Order marked ${next.replace("_", " ")}`);
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to update"));
    } finally {
      setActing(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Laboratory" />
        <StatGridLoader />
        <SectionLoader lines={5} />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Laboratory" />
        <ErrorState message={error ?? "Failed to load"} onRetry={refetch} />
      </div>
    );
  }

  const counts = { ordered: 0, in_progress: 0, completed: 0, verified: 0 } as Record<string, number>;
  data.orders.items.forEach((o) => (counts[o.status] = (counts[o.status] ?? 0) + 1));

  const stats: Stat[] = [
    { label: "Pending Orders", value: String(counts.ordered), icon: "FlaskConical" },
    { label: "In Progress", value: String(counts.in_progress), icon: "Loader" },
    { label: "Completed", value: String(counts.completed), icon: "CheckCircle2" },
    { label: "Results Uploaded", value: String(data.results.total), icon: "BadgeCheck" },
  ];

  const columns: Column<LabOrder>[] = [
    { key: "id", header: "ID", render: (r) => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span> },
    { key: "test", header: "Test", render: (r) => r.testName },
    { key: "date", header: "Ordered", render: (r) => new Date(r.createdAt ?? "").toLocaleDateString() },
    { key: "status", header: "Status", render: (r) => <LabStatusBadge status={r.status} /> },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (r) =>
        NEXT_STATUS[r.status] ? (
          <Button size="sm" disabled={acting === r._id} onClick={() => advance(r._id, r.status)}>
            Mark {NEXT_STATUS[r.status]!.replace("_", " ")}
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">Done</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Laboratory" description="Authorised test orders — process and upload results." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s, i) => (
          <StatCard key={s.label} label={s.label} value={s.value} icon={getIcon(s.icon)} accent={i % 2 === 0 ? "navy" : "teal"} />
        ))}
      </div>

      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">Test Orders</h2>
          <Button asChild variant="ghost" size="sm"><Link to="/app/lab/orders">All <ArrowRight className="h-3.5 w-3.5" /></Link></Button>
        </div>
        <DataTable columns={columns} data={data.orders.items} empty="No test orders." />
      </Card>

      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-secondary" />
          <h2 className="text-base font-semibold">Verified Results</h2>
        </div>
        {data.results.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">No results uploaded yet.</p>
        ) : (
          <div className="space-y-2">
            {data.results.items.map((r) => (
              <div key={r._id} className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm">
                <span className="font-mono text-xs text-muted-foreground">{r._id.slice(-6).toUpperCase()}</span>
                <span className="text-xs text-muted-foreground">{r.status}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
