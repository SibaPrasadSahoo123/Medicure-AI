import { useState } from "react";
import { FileText } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Button } from "@/components/ui/button";
import { PrescriptionStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { prescriptionsService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { formatDate } from "@/lib/format";
import type { Prescription } from "@/types";

export default function Prescriptions() {
  const [acting, setActing] = useState<string | null>(null);
  const { data, loading, error, refetch } = useApi(() => prescriptionsService.list({ limit: 100 }), []);

  const approve = async (id: string) => {
    setActing(id);
    try { await prescriptionsService.approve(id); toast.success("Prescription approved"); refetch(); }
    catch (e) { toast.error(apiErrorMessage(e, "Failed")); }
    finally { setActing(null); }
  };

  if (loading) return <div className="space-y-6"><PageHeader title="Prescriptions" /><SectionLoader lines={4} /></div>;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const columns: Column<Prescription>[] = [
    { key: "id", header: "ID", render: r => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span> },
    { key: "date", header: "Created", render: r => formatDate(r.createdAt) },
    { key: "status", header: "Status", render: r => <PrescriptionStatusBadge status={r.status} /> },
    { key: "actions", header: "", className: "text-right", render: r =>
      r.status === "created"
        ? <Button size="sm" disabled={acting === r._id} onClick={() => approve(r._id)}>
            {acting === r._id ? "Approving…" : "Approve"}
          </Button>
        : <span className="text-xs text-muted-foreground capitalize">{r.status}</span>
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Prescriptions" description={`${data?.total ?? 0} prescriptions`} />
      {(data?.items ?? []).length === 0
        ? <EmptyState icon={FileText} title="No prescriptions" description="No prescriptions found." />
        : <DataTable columns={columns} data={data!.items} empty="No prescriptions." />}
    </div>
  );
}
