import { Link } from "react-router-dom";
import { ArrowRight, HeartPulse, Users, Clock, CheckCircle2 } from "lucide-react";
import { DashboardHero } from "@/components/shared/DashboardHero";
import { PageHeader } from "@/components/shared/PageHeader";
import { Stagger, StaggerItem } from "@/components/shared/motion";
import { StatGridLoader, SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { StatCard } from "@/components/shared/StatCard";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AppointmentStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { appointmentsService } from "@/services/resources";
import { getIcon } from "@/lib/icons";
import { nameOf } from "@/lib/format";
import { useAuth } from "@/context/AuthContext";
import type { Appointment, ListResponse } from "@/types";
import type { Stat } from "@/data/demo";

export default function NurseDashboard() {
  const { user } = useAuth();
  const nurseName = user?.name ?? "Nurse";
  const { data, loading, error, refetch } = useApi<{ appointments: ListResponse<Appointment> }>(async () => {
    const appointments = await appointmentsService.list({ limit: 100 });
    return { appointments };
  });

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Nurse Station" />
        <StatGridLoader />
        <SectionLoader lines={4} />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Nurse Station" />
        <ErrorState message={error ?? "Failed to load"} onRetry={refetch} />
      </div>
    );
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const todays = data.appointments.items.filter((a) => String(a.slot.date).slice(0, 10) === todayStr);
  const patientIds = new Set(data.appointments.items.map((a) => nameOf(a.patientId)));
  const pending = data.appointments.items.filter((a) => a.status === "pending").length;

  const stats: Stat[] = [
    { label: "Today's Patients", value: String(new Set(todays.map((a) => nameOf(a.patientId))).size), icon: "Users" },
    { label: "Total Patients", value: String(patientIds.size), icon: "HeartPulse" },
    { label: "Pending Appointments", value: String(pending), icon: "Clock" },
    { label: "Completed", value: String(data.appointments.items.filter((a) => a.status === "completed").length), icon: "CheckCircle2" },
  ];

  const columns: Column<Appointment>[] = [
    { key: "patient", header: "Patient", render: (r) => <span className="font-medium">{nameOf(r.patientId)}</span> },
    { key: "doctor", header: "Doctor", render: (r) => nameOf(r.doctorId) },
    { key: "time", header: "Time", render: (r) => `${r.slot.date.slice(0, 10)} · ${r.slot.startTime}` },
    { key: "status", header: "Status", render: (r) => <AppointmentStatusBadge status={r.status} /> },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: () => (
        <Button asChild size="sm" variant="outline"><Link to="/app/nurse/vitals"><HeartPulse className="h-3.5 w-3.5" /> Vitals</Link></Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <DashboardHero
        name={nurseName}
        tagline="Today's ward patients, vital monitoring and nursing tasks."
        roleBadge="Nurse Station"
        badgeIcon={HeartPulse}
        gradientClass="from-[#9D174D] to-[#102A43]"
        glowColor="rgba(236,72,153,0.22)"
        actions={[
          { label: "My Patients", to: "/app/nurse/patients", icon: Users, variant: "primary" },
          { label: "Vitals", to: "/app/nurse/vitals", icon: HeartPulse, variant: "outline" },
        ]}
        stats={[
          { icon: Users, label: "today's patients", value: String(new Set(todays.map((a) => nameOf(a.patientId))).size), accentClass: "text-pink-300" },
          { icon: Clock, label: "pending", value: String(pending), accentClass: "text-amber-300" },
          { icon: CheckCircle2, label: "completed", value: String(data.appointments.items.filter((a) => a.status === "completed").length), accentClass: "text-green-300" },
        ]}
      />

      <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s, i) => (
          <StaggerItem key={s.label}>
            <StatCard label={s.label} value={s.value} icon={getIcon(s.icon)} accent={i % 2 === 0 ? "navy" : "teal"} />
          </StaggerItem>
        ))}
      </Stagger>

      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">Today's Patients</h2>
          <Button asChild variant="ghost" size="sm"><Link to="/app/nurse/patients">View all <ArrowRight className="h-3.5 w-3.5" /></Link></Button>
        </div>
        <DataTable columns={columns} data={todays} empty="No patients today." />
      </Card>
    </div>
  );
}
