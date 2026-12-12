import { ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Badge } from "@/components/ui/badge";
import { useApi } from "@/hooks/useApi";
import { auditService } from "@/services/resources";
import type { AuditLog } from "@/types";

export default function AuditLogs() {
  const { data, loading, error, refetch } = useApi(() => auditService.list({ limit: 100 }), []);

  if (loading) return <div className="space-y-6"><PageHeader title="Audit Logs" /><SectionLoader lines={5} /></div>;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const columns: Column<AuditLog>[] = [
    { key: "action", header: "Action", render: r => <span className="font-mono text-xs">{r.action}</span> },
    { key: "actor", header: "Actor", render: r => <span className="text-xs">{r.actorId?.slice(-6).toUpperCase()}</span> },
    { key: "role", header: "Role", render: r => r.actorRole ? <Badge variant="outline" className="capitalize">{r.actorRole}</Badge> : <span>—</span> },
    { key: "target", header: "Target", render: r => r.targetType ? <span className="text-xs capitalize">{r.targetType}</span> : <span>—</span> },
    { key: "time", header: "Time", render: r => <span className="text-xs">{new Date(r.timestamp).toLocaleString()}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Audit Logs" description={`${data?.total ?? 0} events recorded`} />
      {(data?.items ?? []).length === 0
        ? <EmptyState icon={ShieldCheck} title="No events yet" description="Audit events will appear here as users take actions." />
        : <DataTable columns={columns} data={data!.items} empty="No logs." />}
    </div>
  );
}
