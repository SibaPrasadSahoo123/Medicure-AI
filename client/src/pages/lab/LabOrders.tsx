import { useState, useRef } from "react";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { LabStatusBadge } from "@/components/shared/StatusBadge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useApi } from "@/hooks/useApi";
import { labService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { getIcon } from "@/lib/icons";
import type { LabOrder, LabStatus, ListResponse } from "@/types";

const STATUS_OPTIONS: { label: string; value: string }[] = [
  { label: "All Statuses", value: "all" },
  { label: "Ordered", value: "ordered" },
  { label: "Received", value: "received" },
  { label: "In Progress", value: "in_progress" },
  { label: "Completed", value: "completed" },
  { label: "Verified", value: "verified" },
];

const NEXT_STATUS: Record<string, string | null> = {
  ordered: "received",
  received: "in_progress",
  in_progress: "completed",
  completed: "verified",
  verified: null,
};

const NEXT_LABEL: Record<string, string> = {
  ordered: "Mark Received",
  received: "Start Processing",
  in_progress: "Mark Completed",
  completed: "Verify",
  verified: "",
};

function patientName(p: LabOrder["patientId"]): string {
  if (typeof p === "object" && p !== null) return p.name;
  return "—";
}

export default function LabOrders() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [acting, setActing] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounce search input
  const handleSearch = (val: string) => {
    setSearch(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(val);
      setPage(1);
    }, 350);
  };

  const params: Record<string, unknown> = { page, limit: 20 };
  if (debouncedSearch) params.search = debouncedSearch;
  if (statusFilter !== "all") params.status = statusFilter;

  const { data, loading, error, refetch } = useApi<ListResponse<LabOrder>>(
    () => labService.listOrders(params),
    [page, debouncedSearch, statusFilter]
  );

  const advance = async (order: LabOrder) => {
    const next = NEXT_STATUS[order.status];
    if (!next) return;
    setActing(order._id);
    try {
      await labService.updateOrderStatus(order._id, next);
      toast.success(`Order marked as ${next.replace("_", " ")}`);
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to update status"));
    } finally {
      setActing(null);
    }
  };

  const FlaskIcon = getIcon("FlaskConical");

  const columns: Column<LabOrder>[] = [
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
          {r.testCode && (
            <p className="text-xs text-muted-foreground font-mono">{r.testCode}</p>
          )}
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
      key: "ordered",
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
      key: "action",
      header: "",
      className: "text-right",
      render: (r) => {
        const next = NEXT_STATUS[r.status];
        if (!next) return <span className="text-xs text-muted-foreground">Done</span>;
        return (
          <Button
            size="sm"
            variant={r.priority === "urgent" ? "default" : "outline"}
            disabled={acting === r._id}
            onClick={() => advance(r)}
          >
            {NEXT_LABEL[r.status]}
          </Button>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Test Orders"
        description="All authorised lab test orders for your hospital."
      />

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by test name or code…"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Card>

      {/* Table */}
      <Card className="p-5">
        {loading ? (
          <SectionLoader lines={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            icon={FlaskIcon}
            title="No test orders found"
            description={
              debouncedSearch || statusFilter !== "all"
                ? "No orders match your filters."
                : "No authorised lab orders yet."
            }
          />
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs text-muted-foreground">
                {data.total} order{data.total !== 1 ? "s" : ""} total
              </p>
            </div>
            <DataTable columns={columns} data={data.items} empty="No orders." />

            {/* Pagination */}
            {data.pages > 1 && (
              <div className="mt-4 flex items-center justify-between gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="h-4 w-4" /> Previous
                </Button>
                <span className="text-xs text-muted-foreground">
                  Page {page} of {data.pages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
