/**
 * 8.2 — Field-limited consent-gated patient view.
 * Only renders sections the caregiver is authorised to see.
 */
import { User, HeartPulse, Pill, ShieldCheck, AlertCircle, Info, Lock } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConsentStatusBadge } from "@/components/shared/StatusBadge";
import { useCaregiverGuard } from "@/hooks/useCaregiverGuard";
import { NoAccessState } from "@/components/caregiver/NoAccessState";
import { formatDate } from "@/lib/format";

const FIELD_LABELS: Record<string, string> = {
  medications:  "Medications & Prescriptions",
  schedules:    "Medicine Schedule",
  status_notes: "Status Notes",
  photos:       "Care Photos",
  vitals:       "Health Profile & Vitals",
};

const ALL_FIELDS = ["vitals", "medications", "schedules", "status_notes", "photos"] as const;

export default function CaregiverPatientView() {
  const guard = useCaregiverGuard();

  if (guard.loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Patient View" />
        <SectionLoader lines={5} />
      </div>
    );
  }

  if (!guard.patientView) {
    return (
      <div className="space-y-6">
        <PageHeader title="Patient View" />
        <NoAccessState state={guard.state} onRefetch={guard.refetch} />
      </div>
    );
  }

  const pv = guard.patientView;
  const granted = new Set(pv.authorisedFields);
  const lockedFields = ALL_FIELDS.filter(f => !granted.has(f));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Patient View"
        description="You only see information you have been authorised to access."
      />

      {/* Consent banner */}
      <Card className="border-secondary/40 bg-secondary/5 p-4">
        <div className="flex flex-wrap items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-secondary shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold">Access authorised by patient</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Purpose: {pv.consent.purpose} · Expires {formatDate(pv.consent.expiresAt)}
            </p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {pv.authorisedFields.map(f => (
                <Badge key={f} variant="outline" className="text-xs">
                  {FIELD_LABELS[f] ?? f}
                </Badge>
              ))}
            </div>
          </div>
          <ConsentStatusBadge status={pv.consent.status} />
        </div>
      </Card>

      {/* Patient identity */}
      <Card className="p-5">
        <div className="flex items-center gap-3 mb-3">
          <div className="rounded-xl bg-primary/10 p-2 text-primary">
            <User className="h-5 w-5" />
          </div>
          <h2 className="text-base font-semibold">Patient</h2>
        </div>
        <p className="text-xl font-bold">{pv.name}</p>
        {pv.email && (
          <p className="text-sm text-muted-foreground">{pv.email}</p>
        )}
        {pv.relation && (
          <p className="text-sm text-muted-foreground mt-0.5">
            Your relation:{" "}
            <span className="font-medium capitalize">{pv.relation}</span>
          </p>
        )}
      </Card>

      {/* Vitals / Health Profile */}
      {granted.has("vitals") && (
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <HeartPulse className="h-4 w-4 text-secondary" />
            <h2 className="text-base font-semibold">Health Profile</h2>
          </div>
          {!pv.profile ? (
            <p className="text-sm text-muted-foreground">No profile data available.</p>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(
                  [
                    ["Gender",      pv.profile.gender],
                    ["Blood Group", pv.profile.bloodGroup],
                    ["Height",      pv.profile.heightCm ? `${pv.profile.heightCm} cm` : null],
                    ["Weight",      pv.profile.weightKg ? `${pv.profile.weightKg} kg` : null],
                  ] as [string, string | null | undefined][]
                )
                  .filter(([, v]) => v)
                  .map(([label, val]) => (
                    <div key={label} className="rounded-lg bg-muted/40 px-3 py-2">
                      <p className="text-xs text-muted-foreground">{label}</p>
                      <p className="text-sm font-medium capitalize">{val}</p>
                    </div>
                  ))}
              </div>

              {(pv.profile.allergies ?? []).length > 0 && (
                <div className="rounded-lg bg-orange-50 dark:bg-orange-900/10 border border-orange-200 dark:border-orange-800 px-3 py-2">
                  <p className="text-xs text-orange-700 dark:text-orange-400 font-medium flex items-center gap-1 mb-1">
                    <AlertCircle className="h-3.5 w-3.5" /> Allergies
                  </p>
                  <p className="text-sm">{pv.profile.allergies!.join(", ")}</p>
                </div>
              )}

              {(pv.profile.chronicConditions ?? []).length > 0 && (
                <div className="rounded-lg bg-muted/40 px-3 py-2">
                  <p className="text-xs text-muted-foreground mb-1">Chronic Conditions</p>
                  <p className="text-sm font-medium">
                    {pv.profile.chronicConditions!.join(", ")}
                  </p>
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* Recent Prescriptions */}
      {granted.has("medications") && (
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <Pill className="h-4 w-4 text-secondary" />
            <h2 className="text-base font-semibold">Recent Prescriptions</h2>
          </div>
          {!pv.recentPrescriptions?.length ? (
            <EmptyState
              icon={Pill}
              title="No prescriptions"
              description="No recent prescriptions found for this patient."
            />
          ) : (
            <div className="space-y-3">
              {pv.recentPrescriptions.map(rx => (
                <div key={rx._id} className="rounded-lg border border-border p-3">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs text-muted-foreground">{formatDate(rx.createdAt)}</p>
                    <Badge variant="outline" className="text-xs capitalize">
                      {rx.status}
                    </Badge>
                  </div>
                  <div className="space-y-1.5">
                    {rx.items.map((item, i) => (
                      <div
                        key={i}
                        className="flex flex-wrap items-baseline gap-x-2 text-sm"
                      >
                        <span className="font-medium">{item.medicineName}</span>
                        {item.dosage && (
                          <span className="text-muted-foreground">{item.dosage}</span>
                        )}
                        {item.frequency && (
                          <span className="text-muted-foreground">· {item.frequency}</span>
                        )}
                        {item.duration && (
                          <span className="text-muted-foreground">· {item.duration}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Locked sections notice */}
      {lockedFields.length > 0 && (
        <Card className="border-dashed p-4">
          <div className="flex items-start gap-2">
            <Lock className="h-4 w-4 shrink-0 text-muted-foreground mt-0.5" />
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Some sections are not accessible
              </p>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {lockedFields.map(f => (
                  <span
                    key={f}
                    className="text-xs text-muted-foreground bg-muted rounded-full px-2.5 py-0.5"
                  >
                    {FIELD_LABELS[f]}
                  </span>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1">
                <Info className="h-3 w-3" />
                Ask the patient to update your permissions from their Consents page.
              </p>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
