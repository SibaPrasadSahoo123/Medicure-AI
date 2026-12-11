import { useState } from "react";
import { History, ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { LabStatusBadge } from "@/components/shared/StatusBadge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useApi } from "@/hooks/useApi";
import { labService } from "@/services/resources";
import type { LabOrder, LabResult, LabStatus, ListResponse } from "@/types";

interface Bundle {
  orders: ListResponse<LabOrder>;
  results: ListResponse<LabResult>;
}

type Tab = "orders" | "results";

function patientName(p: LabOrder["patientId"]): string {
  if (typeof p === "object" && p !== null) return p.name;
  return "—";
}

function resultTestName(r: LabResult): string {
  if (typeof r.labOrderId === "object" && r.labOrderId !== null) return r.labOrderId.testName;
  return "—";
}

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

export default function LabHistory() {
  const [tab, setTab] = useState<Tab>("orders");
  const [orderPage, setOrderPage] = useState(1);
  const [resultPage, setResultPage] = useState(1);

  const { data, loading, error, refetch } = useApi<Bundle>(
    async () => {
      const [orders, results] = await Promise.all([
        labService.listOrders({
          status: "completed",
          page: orderPage,
          limit: 20,
        }),
        labService.listResults({ page: resultPage, limit: 20 }),
      ]);
      return { orders, results };
    },
    [orderPage, resultPage]
  );

  const orderColumns: Column<LabOrder>[] = [
    {
      key: "id",
      header: "Order ID",
      render: (r) => (
        <span className="font-mono text-xs text-muted-foreground">
          #{r._id.slice(-8).toUpperCase()}
        </span>
      ),
    },
    {
      key: "test",
      header: "Test",
      render: (r) => (
        <div>
          <p className="font-medium text-sm">{r.testName}</p>
          {r.testCode && <p className="text-xs text-muted-foreground">{r.testCode}</p>}
        </div>
      ),
    },
    {
      key: "patient",
      header: "Patient",
      render: (r) => <span className="text-sm">{patientName(r.patientId)}</span>,
    },
    {
      key: "priority",
      header: "Priority",
      render: (r) =>
        r.priority === "urgent" ? (
          <Badge variant="danger" className="text-xs">Urgent</Badge>
        ) : (
          <Badge variant="secondary" className="text-xs">Routine</Badge>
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
  ];

  const resultColumns: Column<LabResult>[] = [
    {
      key: "id",
      header: "Result ID",
      render: (r) => (
        <span className="font-mono text-xs text-muted-foreground">
          #{r._id.slice(-8).toUpperCase()}
        </span>
      ),
    },
    {
      key: "test",
      header: "Test",
      render: (r) => <span className="font-medium text-sm">{resultTestName(r)}</span>,
    },
    {
      key: "file",
      header: "File",
      render: (r) =>
        r.resultFileUrl ? (
          <a
            href={`http://localhost:5000${r.resultFileUrl}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            <FileText className="h-3.5 w-3.5" />
            View
          </a>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: "verified",
      header: "Verified On",
      render: (r) => (
        <span className="text-xs text-muted-foreground">
          {r.verifiedAt ? new Date(r.verifiedAt).toLocaleDateString() : "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <ResultStatusBadge status={r.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lab History"
        description="Completed orders and all uploaded results."
      />

      {/* Tabs */}
      <div className="flex gap-1 rounded-lg border border-border bg-muted/40 p-1 w-fit">
        {(["orders", "results"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-md px-5 py-1.5 text-sm font-medium capitalize transition-colors ${
              tab === t
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t === "orders" ? "Completed Orders" : "All Results"}
          </button>
        ))}
      </div>

      {loading ? (
        <SectionLoader lines={6} />
      ) : error || !data ? (
        <ErrorState message={error ?? "Failed to load"} onRetry={refetch} />
      ) : tab === "orders" ? (
        <Card className="p-5">
          <div className="mb-3">
            <p className="text-xs text-muted-foreground">
              {data.orders.total} completed order{data.orders.total !== 1 ? "s" : ""}
            </p>
          </div>
          {data.orders.items.length === 0 ? (
            <EmptyState
              icon={History}
              title="No completed orders"
              description="Orders processed to completion will appear here."
            />
          ) : (
            <>
              <DataTable columns={orderColumns} data={data.orders.items} empty="No orders." />
              {data.orders.pages > 1 && (
                <div className="mt-4 flex items-center justify-between">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={orderPage <= 1}
                    onClick={() => setOrderPage((p) => p - 1)}
                  >
                    <ChevronLeft className="h-4 w-4" /> Previous
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    Page {orderPage} of {data.orders.pages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={orderPage >= data.orders.pages}
                    onClick={() => setOrderPage((p) => p + 1)}
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </>
          )}
        </Card>
      ) : (
        <Card className="p-5">
          <div className="mb-3">
            <p className="text-xs text-muted-foreground">
              {data.results.total} result{data.results.total !== 1 ? "s" : ""} total
            </p>
          </div>
          {data.results.items.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No results yet"
              description="Uploaded results will appear here."
            />
          ) : (
            <>
              <DataTable columns={resultColumns} data={data.results.items} empty="No results." />
              {data.results.pages > 1 && (
                <div className="mt-4 flex items-center justify-between">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={resultPage <= 1}
                    onClick={() => setResultPage((p) => p - 1)}
                  >
                    <ChevronLeft className="h-4 w-4" /> Previous
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    Page {resultPage} of {data.results.pages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={resultPage >= data.results.pages}
                    onClick={() => setResultPage((p) => p + 1)}
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </>
          )}
        </Card>
      )}
    </div>
  );
}
