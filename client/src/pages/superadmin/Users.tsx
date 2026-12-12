import { useState } from "react";
import { Users as UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/useApi";
import { usersService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { formatDate } from "@/lib/format";
import type { User } from "@/types";
import { ROLE_LABELS } from "@/data/demo";

export default function Users() {
  const [deactivating, setDeactivating] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState("all");
  const { data, loading, error, refetch } = useApi(() => usersService.list({ limit: 200 }), []);

  const deactivate = async (id: string) => {
    setDeactivating(id);
    try { await usersService.deactivate(id); toast.success("User deactivated"); refetch(); }
    catch (e) { toast.error(apiErrorMessage(e, "Failed")); }
    finally { setDeactivating(null); }
  };

  if (loading) return <div className="space-y-6"><PageHeader title="Users" /><SectionLoader lines={4} /></div>;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const roles = ["all", ...Array.from(new Set((data?.items ?? []).map(u => u.role)))];
  const users = (data?.items ?? []).filter(u => roleFilter === "all" || u.role === roleFilter);

  const columns: Column<User>[] = [
    { key: "name", header: "Name", render: r => <span className="font-medium">{r.name}</span> },
    { key: "email", header: "Email", render: r => <span className="text-xs">{r.email}</span> },
    { key: "role", header: "Role", render: r => <Badge variant="outline" className="capitalize">{ROLE_LABELS[r.role] ?? r.role}</Badge> },
    { key: "status", header: "Status", render: r => (
      <Badge variant={r.status === "active" ? "success" : "secondary"} className="capitalize">{r.status ?? "active"}</Badge>
    )},
    { key: "joined", header: "Joined", render: r => formatDate(r.lastLoginAt) },
    { key: "actions", header: "", className: "text-right", render: r => (
      r.status !== "inactive"
        ? <Button size="sm" variant="outline" disabled={deactivating === (r._id ?? r.id)}
            onClick={() => deactivate(r._id ?? r.id)}>Deactivate</Button>
        : <span className="text-xs text-muted-foreground">Inactive</span>
    )},
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Users" description={`${data?.total ?? 0} registered users`} />
      <div className="flex flex-wrap gap-2">
        {roles.map(r => (
          <Button key={r} size="sm" variant={roleFilter === r ? "default" : "outline"}
            onClick={() => setRoleFilter(r)} className="capitalize">{r}</Button>
        ))}
      </div>
      {users.length === 0
        ? <EmptyState icon={UsersIcon} title="No users" description="No users match this filter." />
        : <DataTable columns={columns} data={users.map(u => ({ ...u, _id: u._id ?? u.id }))} empty="No users." />}
    </div>
  );
}
