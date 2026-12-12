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
import { useApi } from "@/hooks/useApi";
import { labService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { formatDate } from "@/lib/format";
import type { LabResult } from "@/types";

export default function LabResults() {
  const [acting, setActing] = useState<string | null>(null);
  const { data, loading, error, refetch } = useApi(() => labService.listResults({ limit: 100 }), []);

  const review = async (id: string) => {
    setActing(id);
    try { await labService.reviewResult(id); toast.success("Result reviewed"); refetch(); }
    catch (e) { toast.error(apiErrorMessage(e, "Failed")); }
    finally { setActing(null); }
  };

  if (loading) return <div className="space-y-6"><PageHeader title="Results" /><SectionLoader lines={4} /></div>;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const columns: Column<LabResult>[] = [
    { key: "id", header: "ID", render: r => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span> },
    { key: "date", header: "Uploaded", render: r => formatDate(r.createdAt) },
    { key: "status", header: "Status", render: r => (
      <Badge variant={r.status === "verified" ? "success" : r.status === "reviewed" ? "default" : "warning"} className="capitalize">
        {r.status}
      </Badge>
    )},
    { key: "actions", header: "", className: "text-right", render: r =>
      r.status === "completed"
        ? <Button size="sm" disabled={acting === r._id} onClick={() => review(r._id)}>Review</Button>
        : <span className="text-xs text-muted-foreground capitalize">{r.status}</span>
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Results" description={`${data?.total ?? 0} results`} />
      {(data?.items ?? []).length === 0
        ? <EmptyState icon={FlaskConical} title="No results" description="No lab results uploaded yet." />
        : <DataTable columns={columns} data={data!.items} empty="No results." />}
    </div>
  );
}
