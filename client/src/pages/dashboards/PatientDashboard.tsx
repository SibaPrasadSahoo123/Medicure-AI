import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, HeartHandshake } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatGridLoader, SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { StatCard } from "@/components/shared/StatCard";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { AppointmentStatusBadge, ConsentStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import {
  appointmentsService,
  consentsService,
  invoicesService,
  patientsService,
} from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { getIcon } from "@/lib/icons";
import { nameOf } from "@/lib/format";
import type {
  Appointment,
  Consent,
  Invoice,
  ListResponse,
  PatientProfile,
} from "@/types";
import type { Stat } from "@/data/demo";

interface Bundle {
  appointments: ListResponse<Appointment>;
  consents: ListResponse<Consent>;
  invoices: ListResponse<Invoice>;
  patient: PatientProfile | null;
  records: ListResponse<{ _id: string; type: string; title?: string }> | null;
  hasAiSummary: boolean;
}

export default function PatientDashboard() {
  const [revoking, setRevoking] = useState<string | null>(null);

  const { data, loading, error, refetch } = useApi<Bundle>(async () => {
    const [appointments, consents, invoices, me] = await Promise.all([
      appointmentsService.list({ limit: 100 }),
      consentsService.list({ limit: 100 }),
      invoicesService.list({ limit: 100 }),
      patientsService.me().catch(() => null),
    ]);
    let records = null;
    let hasAiSummary = false;
    if (me?.patient) {
      records = await patientsService.records(me.patient._id).catch(() => ({ success: true, items: [], total: 0, page: 1, limit: 20, pages: 0 }));
      hasAiSummary = records.items.some((r) => r.type === "ai_summary");
    }
    return { appointments, consents, invoices, patient: me?.patient ?? null, records, hasAiSummary };
  });

  const revokeConsent = async (id: string) => {
    setRevoking(id);
    try {
      await consentsService.revoke(id);
      toast.success("Consent revoked");
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to revoke"));
    } finally {
      setRevoking(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Patient Portal" />
        <StatGridLoader />
        <SectionLoader lines={4} />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Patient Portal" />
        <ErrorState message={error ?? "Failed to load"} onRetry={refetch} />
      </div>
    );
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const upcoming = data.appointments.items.filter(
    (a) => ["pending", "confirmed"].includes(a.status) && String(a.slot.date).slice(0, 10) >= todayStr
  );
  const activeConsents = data.consents.items.filter((c) => c.status === "active");
  const unpaid = data.invoices.items.filter((i) => i.status === "pending");

  const stats: Stat[] = [
    { label: "Upcoming Appointments", value: String(upcoming.length), icon: "CalendarDays" },
    { label: "Active Consents", value: String(activeConsents.length), icon: "ShieldCheck" },
    { label: "Medical Records", value: String(data.records?.total ?? 0), icon: "FileText" },
    { label: "Pending Bills", value: String(unpaid.length), icon: "Receipt" },
  ];

  const apptColumns: Column<Appointment>[] = [
    { key: "hospital", header: "Hospital", render: (r) => {
      if (typeof r.hospitalId === "object" && r.hospitalId !== null) return r.hospitalId.name;
      return "—";
    }},
    { key: "doctor", header: "Doctor", render: (r) => nameOf(r.doctorId) },
    { key: "time", header: "Date · Time", render: (r) => `${r.slot.date.slice(0, 10)} · ${r.slot.startTime}` },
    { key: "status", header: "Status", render: (r) => <AppointmentStatusBadge status={r.status} /> },
  ];

  const consentColumns: Column<Consent>[] = [
    { key: "grantedToType", header: "Granted to", render: (r) => {
      // Show hospital name if available, else grantee name, else just the type
      if (r.hospitalId && typeof r.hospitalId === "object") {
        return <span>{r.hospitalId.name} <span className="text-xs text-muted-foreground capitalize">({r.grantedToType})</span></span>;
      }
      if (r.grantedToId && typeof r.grantedToId === "object") {
        return <span>{r.grantedToId.name} <span className="text-xs text-muted-foreground capitalize">({r.grantedToType})</span></span>;
      }
      return <span className="capitalize">{r.grantedToType}</span>;
    }},
    { key: "purpose", header: "Purpose", render: (r) => r.purpose },
    { key: "scope", header: "Scope", render: (r) => <span className="text-xs text-muted-foreground">{r.scope.join(", ")}</span> },
    { key: "expiresAt", header: "Expires", render: (r) => r.expiresAt.slice(0, 10) },
    { key: "status", header: "Status", render: (r) => <ConsentStatusBadge status={r.status} /> },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (r) =>
        r.status === "active" ? (
          <Dialog>
            <DialogTrigger asChild>
              <Button size="sm" variant="destructive" disabled={revoking === r._id}>Revoke</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Revoke this consent?</DialogTitle>
                <DialogDescription>
                  Revoking will immediately stop access to your records for this grantee. This cannot be undone.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => {}}>Cancel</Button>
                <Button variant="destructive" disabled={revoking === r._id} onClick={() => revokeConsent(r._id)}>
                  {revoking === r._id ? "Revoking…" : "Revoke access"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        ) : (
          <Badge variant="outline">{r.status}</Badge>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Patient Portal"
        description="Manage your appointments, records and consents."
        actions={<Button asChild><Link to="/app/patient/book"><CalendarDays className="h-4 w-4" /> Book appointment</Link></Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s, i) => (
          <StatCard key={s.label} label={s.label} value={s.value} icon={getIcon(s.icon)} accent={i % 2 === 0 ? "navy" : "teal"} />
        ))}
      </div>

      {data.hasAiSummary && (
        <Card className="border-secondary/40 bg-secondary/5 p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-secondary/20 p-2 text-secondary"><HeartHandshake className="h-5 w-5" /></div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold">AI Draft Summary Available</h3>
                  <Badge variant="secondary">AI-generated draft</Badge>
                </div>
                <p className="mt-0.5 text-sm text-muted-foreground">Review, correct if needed, and approve. AI summaries are never used for clinical decisions without your approval.</p>
              </div>
            </div>
            <Button asChild size="sm"><Link to="/app/patient/ai-summary">Review & approve</Link></Button>
          </div>
        </Card>
      )}

      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">My Appointments</h2>
          <Button asChild variant="ghost" size="sm"><Link to="/app/patient/history">History</Link></Button>
        </div>
        <DataTable columns={apptColumns} data={data.appointments.items} empty="No appointments yet." />
      </Card>

      <div>
        <h2 className="mb-3 text-base font-semibold">Active Consents</h2>
        <DataTable columns={consentColumns} data={data.consents.items} empty="No consents granted." />
      </div>
    </div>
  );
}
