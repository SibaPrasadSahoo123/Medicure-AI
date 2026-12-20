import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ListChecks, Stethoscope, FileText, ClipboardCheck, FlaskConical } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { DashboardHero } from "@/components/shared/DashboardHero";
import { Stagger, StaggerItem } from "@/components/shared/motion";
import { StatGridLoader, SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { StatCard } from "@/components/shared/StatCard";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AppointmentStatusBadge, PrescriptionStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { appointmentsService, prescriptionsService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { getIcon } from "@/lib/icons";
import { nameOf } from "@/lib/format";
import { useAuth } from "@/context/AuthContext";
import type { Appointment, ListResponse, Prescription } from "@/types";
import type { Stat } from "@/data/demo";

interface Bundle {
  appointments: ListResponse<Appointment>;
  prescriptions: ListResponse<Prescription>;
}

export default function DoctorDashboard() {
  const { user } = useAuth();
  const doctorName = user?.name ?? "Doctor";
  const [acting, setActing] = useState<string | null>(null);
  const { data, loading, error, refetch } = useApi<Bundle>(async () => {
    const [appointments, prescriptions] = await Promise.all([
      appointmentsService.list({ limit: 100 }),
      prescriptionsService.list({ limit: 100 }),
    ]);
    return { appointments, prescriptions };
  });

  const setStatus = async (id: string, status: string, label: string) => {
    setActing(id);
    try {
      await appointmentsService.updateStatus(id, status);
      toast.success(`Appointment ${label.toLowerCase()}`);
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Action failed"));
    } finally {
      setActing(null);
    }
  };

  const approveRx = async (id: string) => {
    setActing(id);
    try {
      await prescriptionsService.approve(id);
      toast.success("Prescription approved");
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to approve"));
    } finally {
      setActing(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Doctor Workspace" />
        <StatGridLoader />
        <SectionLoader lines={5} />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Doctor Workspace" />
        <ErrorState message={error ?? "Failed to load"} onRetry={refetch} />
      </div>
    );
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const todays = data.appointments.items.filter((a) => String(a.slot.date).slice(0, 10) === todayStr);
  const completedToday = todays.filter((a) => a.status === "completed").length;
  const pendingRx = data.prescriptions.items.filter((p) => p.status === "created").length;

  const stats: Stat[] = [
    { label: "Today's Queue", value: String(todays.length), icon: "ListChecks" },
    { label: "Completed Today", value: String(completedToday), icon: "CheckCircle2" },
    { label: "Pending Rx Approvals", value: String(pendingRx), icon: "ClipboardCheck" },
    { label: "Total Prescriptions", value: String(data.prescriptions.total), icon: "FileText" },
  ];

  const apptColumns: Column<Appointment>[] = [
    { key: "patient", header: "Patient", render: (r) => <span className="font-medium">{nameOf(r.patientId)}</span> },
    { key: "time", header: "Time", render: (r) => `${r.slot.startTime}` },
    { key: "status", header: "Status", render: (r) => <AppointmentStatusBadge status={r.status} /> },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (r) =>
        r.status === "pending" ? (
          <Button size="sm" disabled={acting === r._id} onClick={() => setStatus(r._id, "confirmed", "Confirmed")}>Confirm</Button>
        ) : r.status === "confirmed" ? (
          <Button size="sm" disabled={acting === r._id} onClick={() => setStatus(r._id, "in_consultation", "Started")}>Start</Button>
        ) : r.status === "in_consultation" ? (
          <Button size="sm" disabled={acting === r._id} onClick={() => setStatus(r._id, "completed", "Completed")}>Complete</Button>
        ) : (
          <Button asChild size="sm" variant="outline"><Link to="/app/doctor/queue">View</Link></Button>
        ),
    },
  ];

  const rxColumns: Column<Prescription>[] = [
    { key: "id", header: "ID", render: (r) => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span> },
    { key: "date", header: "Created", render: (r) => new Date(r.createdAt ?? "").toLocaleDateString() },
    { key: "status", header: "Status", render: (r) => <PrescriptionStatusBadge status={r.status} /> },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (r) =>
        r.status === "created" ? (
          <Button size="sm" disabled={acting === r._id} onClick={() => approveRx(r._id)}>Approve</Button>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <DashboardHero
        name={doctorName}
        tagline="Your appointment queue, prescriptions, and clinical tasks."
        roleBadge="Doctor Workspace"
        badgeIcon={Stethoscope}
        gradientClass="from-[#1769AA] to-[#102A43]"
        glowColor="rgba(16,42,67,0.4)"
        actions={[
          { label: "My Queue", to: "/app/doctor/queue", icon: ListChecks, variant: "primary" },
          { label: "AI Summaries", to: "/app/doctor/ai-summaries", icon: FlaskConical, variant: "outline" },
        ]}
        stats={[
          { icon: getIcon("ListChecks"), label: "today", value: String(todays.length), accentClass: "text-teal-300" },
          { icon: getIcon("CheckCircle2"), label: "completed", value: String(completedToday), accentClass: "text-green-300" },
          { icon: getIcon("ClipboardCheck"), label: "pending Rx", value: String(pendingRx), accentClass: "text-amber-300" },
        ]}
      />

      <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s, i) => (
          <StaggerItem key={s.label}>
            <StatCard label={s.label} value={s.value} icon={getIcon(s.icon)} accent={i % 2 === 0 ? "navy" : "teal"} />
          </StaggerItem>
        ))}
      </Stagger>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-secondary" />
            <h2 className="text-base font-semibold">Today's Queue</h2>
          </div>
          <DataTable columns={apptColumns} data={todays} empty="No appointments today." />
        </Card>
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold">Prescriptions</h2>
            <Button asChild variant="ghost" size="sm"><Link to="/app/doctor/prescriptions">All <ArrowRight className="h-3.5 w-3.5" /></Link></Button>
          </div>
          <DataTable columns={rxColumns} data={data.prescriptions.items.slice(0, 6)} empty="No prescriptions yet." />
        </Card>
      </div>
    </div>
  );
}
