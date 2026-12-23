import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Building2, ClipboardCheck, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { DashboardHero } from "@/components/shared/DashboardHero";
import { PageHeader } from "@/components/shared/PageHeader";
import { Stagger, StaggerItem } from "@/components/shared/motion";
import { StatGridLoader, SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { StatCard } from "@/components/shared/StatCard";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DonutChart } from "@/components/shared/Charts";
import { useApi } from "@/hooks/useApi";
import { hospitalsService, usersService, auditService } from "@/services/resources";
import { useAuth } from "@/context/AuthContext";
import { apiErrorMessage } from "@/services/api";
import { getIcon } from "@/lib/icons";
import type { AuditLog, Hospital, ListResponse, User } from "@/types";
import type { ChartPoint, Stat } from "@/data/demo";

interface Bundle {
  hospitals: ListResponse<Hospital>;
  users: ListResponse<User>;
  audit: ListResponse<AuditLog>;
}

const statusBadge = (s: Hospital["status"]) =>
  s === "approved" ? <Badge variant="success">Approved</Badge>
  : s === "pending" ? <Badge variant="warning">Pending</Badge>
  : s === "rejected" ? <Badge variant="danger">Rejected</Badge>
  : <Badge variant="outline">{s}</Badge>;

export default function SuperAdminDashboard() {
  const { user } = useAuth();
  const adminName = user?.name ?? "Admin";
  const [acting, setActing] = useState<string | null>(null);
  const { data, loading, error, refetch } = useApi<Bundle>(async () => {
    const [hospitals, users, audit] = await Promise.all([
      hospitalsService.list({ limit: 100 }),
      usersService.list({ limit: 100 }),
      auditService.list({ limit: 100 }),
    ]);
    return { hospitals, users, audit };
  });

  const handleApprove = async (id: string) => {
    setActing(id);
    try {
      await hospitalsService.approve(id);
      toast.success("Hospital approved");
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to approve"));
    } finally {
      setActing(null);
    }
  };

  const handleReject = async (id: string) => {
    setActing(id);
    try {
      await hospitalsService.reject(id);
      toast.success("Hospital rejected");
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to reject"));
    } finally {
      setActing(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Super Admin Console" description="Platform-wide oversight of hospitals, users and audit activity." />
        <StatGridLoader />
        <SectionLoader lines={5} />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Super Admin Console" />
        <ErrorState message={error ?? "Failed to load"} onRetry={refetch} />
      </div>
    );
  }

  const pending = data.hospitals.items.filter((h) => h.status === "pending").length;
  const stats: Stat[] = [
    { label: "Total Hospitals", value: String(data.hospitals.total), icon: "Building2" },
    { label: "Pending Approvals", value: String(pending), icon: "ClipboardCheck" },
    { label: "Platform Users", value: data.users.total.toLocaleString(), icon: "Users" },
    { label: "Audit Events", value: data.audit.total.toLocaleString(), icon: "ShieldCheck" },
  ];

  const statusCounts = new Map<string, number>();
  data.hospitals.items.forEach((h) => statusCounts.set(h.status, (statusCounts.get(h.status) ?? 0) + 1));
  const donut: ChartPoint[] = Array.from(statusCounts.entries()).map(([label, value]) => ({ label, value }));

  const columns: Column<Hospital>[] = [
    { key: "name", header: "Hospital", render: (r) => <span className="font-medium">{r.name}</span> },
    { key: "city", header: "City", render: (r) => r.address?.city ?? "—" },
    { key: "status", header: "Status", render: (r) => statusBadge(r.status) },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (r) =>
        r.status === "pending" ? (
          <div className="flex justify-end gap-1.5">
            <Button size="sm" disabled={acting === r._id} onClick={() => handleApprove(r._id)}>Approve</Button>
            <Button size="sm" variant="outline" disabled={acting === r._id} onClick={() => handleReject(r._id)}>Reject</Button>
          </div>
        ) : (
          <Button asChild variant="ghost" size="sm">
            <Link to="/app/super-admin/hospitals">View <ArrowRight className="h-3.5 w-3.5" /></Link>
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <DashboardHero
        name={adminName}
        tagline="Platform-wide oversight of hospitals, users and audit activity."
        roleBadge="Super Admin Console"
        badgeIcon={ShieldCheck}
        gradientClass="from-[#1769AA] to-[#102A43]"
        glowColor="rgba(23,105,170,0.3)"
        actions={[
          { label: `${pending} pending approval${pending !== 1 ? "s" : ""}`, to: "/app/super-admin/approvals", icon: ClipboardCheck, variant: "primary" },
          { label: "All Hospitals", to: "/app/super-admin/hospitals", icon: Building2, variant: "outline" },
        ]}
        stats={[
          { icon: Building2,   label: "hospitals",     value: String(data.hospitals.total), accentClass: "text-teal-300" },
          { icon: Users,       label: "platform users", value: String(data.users.total),     accentClass: "text-blue-300" },
          { icon: ShieldCheck, label: "audit events",   value: String(data.audit.total),     accentClass: "text-green-300" },
        ]}
      />

      <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s, i) => (
          <StaggerItem key={s.label}>
            <StatCard label={s.label} value={s.value} icon={getIcon(s.icon)} accent={i % 2 === 0 ? "navy" : "teal"} />
          </StaggerItem>
        ))}
      </Stagger>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold">Hospitals</h2>
            <Button asChild variant="ghost" size="sm"><Link to="/app/super-admin/hospitals">View all <ArrowRight className="h-3.5 w-3.5" /></Link></Button>
          </div>
          <DataTable columns={columns} data={data.hospitals.items} empty="No hospitals yet." />
        </Card>
        <DonutChart data={donut.length ? donut : [{ label: "None", value: 1 }]} title="Hospitals by Status" />
      </div>

      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-secondary" />
          <h2 className="text-base font-semibold">Recent Audit Events</h2>
        </div>
        <div className="space-y-2">
          {data.audit.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">No audit events recorded yet.</p>
          ) : (
            data.audit.items.slice(0, 8).map((a) => (
              <div key={a._id} className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm">
                <span className="font-mono text-xs text-muted-foreground">{a.action}</span>
                <span className="text-xs text-muted-foreground">{new Date(a.timestamp).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
