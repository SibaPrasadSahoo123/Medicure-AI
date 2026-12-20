import { Link } from "react-router-dom";
import { ArrowRight, Building2, Plus, Stethoscope, Users, CalendarDays, ListChecks } from "lucide-react";
import { DashboardHero } from "@/components/shared/DashboardHero";
import { PageHeader } from "@/components/shared/PageHeader";
import { Stagger, StaggerItem } from "@/components/shared/motion";
import { StatGridLoader, SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { StatCard } from "@/components/shared/StatCard";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CategoryBarChart, TrendAreaChart } from "@/components/shared/Charts";
import { AppointmentStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { appointmentsService, doctorsService, patientsService } from "@/services/resources";
import { useAuth } from "@/context/AuthContext";
import { getIcon } from "@/lib/icons";
import { nameOf } from "@/lib/format";
import type { Appointment, Doctor, PatientProfile, ListResponse } from "@/types";
import type { ChartPoint, Stat } from "@/data/demo";

interface Bundle {
  appointments: ListResponse<Appointment>;
  doctors: ListResponse<Doctor>;
  patients: ListResponse<PatientProfile>;
}

const columns: Column<Appointment>[] = [
  { key: "id", header: "ID", render: (r) => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span> },
  { key: "patient", header: "Patient", render: (r) => nameOf(r.patientId) },
  { key: "doctor", header: "Doctor", render: (r) => nameOf(r.doctorId) },
  { key: "time", header: "Date · Time", render: (r) => `${r.slot.date.slice(0, 10)} · ${r.slot.startTime}` },
  { key: "status", header: "Status", render: (r) => <AppointmentStatusBadge status={r.status} /> },
];

export default function HospitalAdminDashboard() {
  const { user } = useAuth();
  const adminName = user?.name ?? "Admin";
  const { data, loading, error, refetch } = useApi<Bundle>(async () => {
    const [appointments, doctors, patients] = await Promise.all([
      appointmentsService.list({ limit: 100 }),
      doctorsService.list({ limit: 100 }),
      patientsService.list({ limit: 100 }),
    ]);
    return { appointments, doctors, patients };
  });

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Hospital Administration" />
        <StatGridLoader />
        <SectionLoader lines={5} />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Hospital Administration" />
        <ErrorState message={error ?? "Failed to load"} onRetry={refetch} />
      </div>
    );
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const todays = data.appointments.items.filter((a) => String(a.slot.date).slice(0, 10) === todayStr);
  const pending = data.appointments.items.filter((a) => a.status === "pending").length;

  const stats: Stat[] = [
    { label: "Today's Appointments", value: String(todays.length), icon: "CalendarDays" },
    { label: "Active Doctors", value: String(data.doctors.total), icon: "Stethoscope" },
    { label: "Registered Patients", value: String(data.patients.total), icon: "Users" },
    { label: "Pending Appointments", value: String(pending), icon: "ListChecks" },
  ];

  // Appointments by status (bar chart).
  const statusMap = new Map<string, number>();
  data.appointments.items.forEach((a) => statusMap.set(a.status, (statusMap.get(a.status) ?? 0) + 1));
  const byStatus: ChartPoint[] = Array.from(statusMap.entries()).map(([label, value]) => ({ label, value }));

  // Appointments by day over last 7 days (area chart).
  const days: ChartPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    const count = data.appointments.items.filter((a) => String(a.slot.date).slice(0, 10) === d).length;
    days.push({ label: d.slice(5), value: count });
  }

  return (
    <div className="space-y-6">
      <DashboardHero
        name={adminName}
        tagline="Manage staff, schedules, and hospital operations."
        roleBadge="Hospital Administration"
        badgeIcon={Building2}
        gradientClass="from-[#B45309] to-[#102A43]"
        glowColor="rgba(180,83,9,0.28)"
        actions={[
          { label: "Add Staff", to: "/app/hospital-admin/staff", icon: Users, variant: "primary" },
          { label: "Appointments", to: "/app/hospital-admin/appointments", icon: CalendarDays, variant: "outline" },
        ]}
        stats={[
          { icon: Stethoscope, label: "doctors",   value: String(data.doctors.total),   accentClass: "text-teal-300" },
          { icon: Users,       label: "patients",  value: String(data.patients.total),  accentClass: "text-blue-300" },
          { icon: CalendarDays, label: "today",    value: String(todays.length),        accentClass: "text-green-300" },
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
        <div className="lg:col-span-2">
          <TrendAreaChart data={days} title="Appointments (last 7 days)" subtitle="Total bookings per day" />
        </div>
        <CategoryBarChart data={byStatus.length ? byStatus : [{ label: "None", value: 0 }]} title="Appointments by Status" />
      </div>

      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">Recent Appointments</h2>
          <Button asChild variant="ghost" size="sm"><Link to="/app/hospital-admin/appointments">View all <ArrowRight className="h-3.5 w-3.5" /></Link></Button>
        </div>
        <DataTable columns={columns} data={data.appointments.items.slice(0, 6)} empty="No appointments yet." />
      </Card>
    </div>
  );
}
