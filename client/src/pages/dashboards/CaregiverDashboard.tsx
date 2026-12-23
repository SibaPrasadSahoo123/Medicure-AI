import { Link } from "react-router-dom";
import { BellRing, CalendarClock, Pill, ShieldCheck, Users, HeartHandshake } from "lucide-react";
import { DashboardHero } from "@/components/shared/DashboardHero";
import { PageHeader } from "@/components/shared/PageHeader";
import { Stagger, StaggerItem } from "@/components/shared/motion";
import { StatGridLoader, SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { StatCard } from "@/components/shared/StatCard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConsentStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { caregiversService, consentsService } from "@/services/resources";
import { useAuth } from "@/context/AuthContext";
import { getIcon } from "@/lib/icons";
import { formatDate } from "@/lib/format";
import type { Consent, ListResponse, CaregiverRecord, Reminder } from "@/types";
import type { Stat } from "@/data/demo";

interface Bundle {
  caregivers: ListResponse<CaregiverRecord>;
  consents: ListResponse<Consent>;
  reminders: ListResponse<Reminder>;
}

export default function CaregiverDashboard() {
  const { user } = useAuth();
  const caregiverName = user?.name ?? "Caregiver";
  const { data, loading, error, refetch } = useApi<Bundle>(async () => {
    const [caregivers, consents, reminders] = await Promise.all([
      caregiversService.list({ limit: 100 }),
      consentsService.list({ limit: 100 }),
      caregiversService.listReminders({ limit: 100, status: "active" }).catch(() => ({ items: [], total: 0, page: 1, limit: 100, pages: 0, success: true })),
    ]);
    return { caregivers, consents, reminders };
  });

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Caregiver Portal" />
        <StatGridLoader />
        <SectionLoader lines={3} />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Caregiver Portal" />
        <ErrorState message={error ?? "Failed to load"} onRetry={refetch} />
      </div>
    );
  }

  const activeConsent = data.consents.items.find((c) => c.status === "active");
  const daysLeft = activeConsent
    ? Math.max(0, Math.ceil((new Date(activeConsent.expiresAt).getTime() - Date.now()) / 86400000))
    : 0;

  const stats: Stat[] = [
    { label: "Authorised Patients", value: String(data.caregivers.total), icon: "Users" },
    { label: "Active Permissions", value: String(data.consents.items.filter((c) => c.status === "active").length), icon: "ShieldCheck" },
    { label: "Access Expires In", value: `${daysLeft} days`, icon: "CalendarClock" },
    { label: "Active Reminders", value: String(data.reminders.total), icon: "ClipboardList" },
  ];

  return (
    <div className="space-y-6">
      <DashboardHero
        name={caregiverName}
        tagline="Limited access to authorised patient information only."
        roleBadge="Caregiver Portal"
        badgeIcon={HeartHandshake}
        gradientClass="from-[#5B21B6] to-[#102A43]"
        glowColor="rgba(91,33,182,0.28)"
        actions={[
          { label: "Patient View", to: "/app/caregiver/patient", icon: Users, variant: "primary" },
          { label: "Reminders", to: "/app/caregiver/reminders", icon: BellRing, variant: "outline" },
        ]}
        stats={[
          { icon: Users,          label: "authorised patients",    value: String(data.caregivers.total), accentClass: "text-purple-300" },
          { icon: ShieldCheck,    label: "active permissions",     value: String(data.consents.items.filter((c) => c.status === "active").length), accentClass: "text-teal-300" },
          { icon: CalendarClock,  label: "days access left",       value: `${daysLeft}d`, accentClass: "text-blue-300" },
        ]}
      />

      <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s, i) => (
          <StaggerItem key={s.label}>
            <StatCard label={s.label} value={s.value} icon={getIcon(s.icon)} accent={i % 2 === 0 ? "navy" : "teal"} />
          </StaggerItem>
        ))}
      </Stagger>

      {activeConsent && (
        <Card className="border-secondary/40 bg-secondary/5 p-5">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-secondary/20 p-2 text-secondary"><ShieldCheck className="h-5 w-5" /></div>
            <div>
              <h3 className="text-sm font-semibold">Authorised access is active</h3>
              <p className="mt-0.5 text-sm text-muted-foreground">
                You can view: {activeConsent.scope.join(", ")}. Access stops automatically if consent is revoked or expires.
              </p>
              <div className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                <CalendarClock className="h-3.5 w-3.5" /> Expires {formatDate(activeConsent.expiresAt)} <ConsentStatusBadge status={activeConsent.status} />
              </div>
            </div>
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <Pill className="h-4 w-4 text-secondary" />
            <h2 className="text-base font-semibold">Authorised Patients</h2>
          </div>
          {data.caregivers.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">No patient has authorised you yet.</p>
          ) : (
            <div className="space-y-2">
              {data.caregivers.items.map((c) => (
                <div key={c._id} className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-sm">
                  <div>
                    <span className="font-medium">
                      {typeof c.userId === "object" ? c.userId.name : "Patient"}
                    </span>
                    <span className="text-muted-foreground"> · {c.relation ?? "Caregiver"}</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {c.authorisedFields.map((f) => (
                      <Badge key={f} variant="outline" className="text-xs">{f}</Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <BellRing className="h-4 w-4 text-secondary" />
            <h2 className="text-base font-semibold">Permissions</h2>
          </div>
          {data.consents.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">No permissions granted.</p>
          ) : (
            <div className="space-y-2">
              {data.consents.items.map((c) => (
                <div key={c._id} className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-sm">
                  <div>
                    <p className="font-medium">{c.purpose}</p>
                    <p className="text-xs text-muted-foreground">Scope: {c.scope.join(", ")}</p>
                  </div>
                  <ConsentStatusBadge status={c.status} />
                </div>
              ))}
            </div>
          )}
          <Button asChild variant="outline" size="sm" className="mt-3"><Link to="/app/caregiver/permissions">View permission details</Link></Button>
        </Card>
      </div>
    </div>
  );
}
