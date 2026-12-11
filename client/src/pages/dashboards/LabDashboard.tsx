import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, FlaskConical, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatGridLoader, SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { StatCard } from "@/components/shared/StatCard";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LabStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { labService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { getIcon } from "@/lib/icons";
import type { LabOrder, LabResult, LabStatus, ListResponse } from "@/types";
import type { Stat } from "@/data/demo";

interface Bundle {
  orders: ListResponse<LabOrder>;
  results: ListResponse<LabResult>;
}

const NEXT_STATUS: Record<string, string | null> = {
  ordered: "received",
  received: "in_progress",
  in_progress: "completed",
  completed: "verified",
  verified: null,
};

const NEXT_LABEL: Record<string, string> = {
  ordered: "Receive",
  received: "Start",
  in_progress: "Complete",
  completed: "Verify",
  verified: "",
};

const RESULT_STATUS_BADGE: Record<
  string,
  { label: string; variant: "default" | "secondary" | "success" | "warning" | "danger" }
> = {
  pending:        { label: "Pending",         variant: "warning" },
  verified:       { label: "Verified",        variant: "default" },
  sent_to_doctor: { label: "Sent to Doctor",  variant: "secondary" },
  reviewed:       { label: "Reviewed",        variant: "success" },
};

function ResultStatusBadge({ status }: { status: string }) {
  const cfg = RESULT_STATUS_BADGE[status] ?? { label: status, variant: "default" as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

function testName(r: LabResult): string {
  if (typeof r.labOrderId === "object" && r.labOrderId !== null) return r.labOrderId.testName;
  return "—";
}

export default function LabDashboard() {
  const [acting, setActing] = useState<string | null>(null);
  const { data, loading, error, refetch } = useApi<Bundle>(async () => {
    const [orders, results] = await Promise.all([
      labService.listOrders({ limit: 100 }),
      labService.listResults({ limit: 10 }),
    ]);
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

  const counts: Record<string, number> = {
    ordered: 0, received: 0, in_progress: 0, completed: 0, verified: 0,
  };
  data.orders.items.forEach((o) => {
    counts[o.status] = (counts[o.status] ?? 0) + 1;
  });
  const pending = counts.ordered + counts.received;
  const urgent = data.orders.items.filter((o) => o.priority === "urgent" && o.status !== "verified").length;

  const stats: Stat[] = [
    { label: "Pending Orders", value: String(pending), icon: "FlaskConical" },
    { label: "In Progress",    value: String(counts.in_progress), icon: "Loader" },
    { label: "Completed",      value: String(counts.completed + counts.verified), icon: "CheckCircle2" },
    { label: "Results Uploaded", value: String(data.results.total), icon: "BadgeCheck" },
  ];

  // Show active orders (not yet completed/verified), urgent first
  const activeOrders = [...data.orders.items]
    .filter((o) => o.status !== "verified")
    .sort((a, b) => {
      if (a.priority === "urgent" && b.priority !== "urgent") return -1;
      if (b.priority === "urgent" && a.priority !== "urgent") return 1;
      return 0;
    })
    .slice(0, 10);

  const orderColumns: Column<LabOrder>[] = [
    {
      key: "id",
      header: "ID",
      render: (r) => (
        <span className="font-mono text-xs text-muted-foreground">
          #{r._id.slice(-6).toUpperCase()}
        </span>
      ),
    },
    {
      key: "test",
      header: "Test",
      render: (r) => (
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm">{r.testName}</span>
          {r.priority === "urgent" && (
            <Badge variant="danger" className="text-xs">Urgent</Badge>
          )}
        </div>
      ),
    },
    {
      key: "date",
      header: "Ordered",
      render: (r) => (
        <span className="text-xs text-muted-foreground">
          {r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <LabStatusBadge status={r.status as LabStatus} />,
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (r) =>
        NEXT_STATUS[r.status] ? (
          <Button
            size="sm"
            variant={r.priority === "urgent" ? "default" : "outline"}
            disabled={acting === r._id}
            onClick={() => advance(r._id, r.status)}
          >
            {NEXT_LABEL[r.status]}
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">Done</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laboratory"
        description="Authorised test orders — process and upload results."
        actions={
          <Button asChild size="sm">
            <Link to="/app/lab/results">
              <Upload className="mr-2 h-4 w-4" />
              Upload Result
            </Link>
          </Button>
        }
      />

      {urgent > 0 && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-2.5 flex items-center gap-2 text-sm">
          <FlaskConical className="h-4 w-4 text-destructive shrink-0" />
          <span>
            <strong>{urgent} urgent</strong> order{urgent > 1 ? "s" : ""} require attention.{" "}
            <Link to="/app/lab/orders?status=ordered" className="underline font-medium text-destructive">
              View now
            </Link>
          </span>
        </div>
      )}

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s, i) => (
          <StatCard
            key={s.label}
            label={s.label}
            value={s.value}
            icon={getIcon(s.icon)}
            accent={i % 2 === 0 ? "navy" : "teal"}
          />
        ))}
      </div>

      {/* Active orders */}
      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">Active Orders</h2>
          <Button asChild variant="ghost" size="sm">
            <Link to="/app/lab/orders">
              All orders <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
        <DataTable
          columns={orderColumns}
          data={activeOrders}
          empty="All orders processed — great work!"
        />
      </Card>

      {/* Recent results */}
      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-secondary" />
            <h2 className="text-base font-semibold">Recent Results</h2>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/app/lab/results">
              All results <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
        {data.results.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">No results uploaded yet.</p>
        ) : (
          <div className="space-y-2">
            {data.results.items.map((r) => (
              <div
                key={r._id}
                className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-muted-foreground">
                    #{r._id.slice(-6).toUpperCase()}
                  </span>
                  <span className="font-medium text-sm">{testName(r)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {r.verifiedAt ? new Date(r.verifiedAt).toLocaleDateString() : ""}
                  </span>
                  <ResultStatusBadge status={r.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
