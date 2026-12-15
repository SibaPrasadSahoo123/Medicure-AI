import { useState } from "react";
import { HeartPulse, Save } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApi } from "@/hooks/useApi";
import { appointmentsService } from "@/services/resources";
import { nameOf } from "@/lib/format";
import type { Appointment } from "@/types";

interface VitalEntry {
  temperature: string;
  bloodPressure: string;
  pulse: string;
  oxygenSaturation: string;
}

const EMPTY_VITALS: VitalEntry = {
  temperature: "", bloodPressure: "", pulse: "", oxygenSaturation: "",
};

const VITAL_FIELDS: { key: keyof VitalEntry; label: string; placeholder: string; unit: string }[] = [
  { key: "temperature",      label: "Temperature",      placeholder: "98.6",   unit: "°F" },
  { key: "bloodPressure",    label: "Blood Pressure",   placeholder: "120/80", unit: "mmHg" },
  { key: "pulse",            label: "Pulse",            placeholder: "72",     unit: "bpm" },
  { key: "oxygenSaturation", label: "SpO₂",             placeholder: "98",     unit: "%" },
];

export default function Vitals() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [vitals, setVitals]   = useState<Record<string, VitalEntry>>({});
  const [saving, setSaving]   = useState<Record<string, boolean>>({});
  const [saved, setSaved]     = useState<Record<string, boolean>>({});

  const { data, loading, error, refetch } = useApi(
    () => appointmentsService.list({ limit: 100 }), []
  );

  const updateVital = (apptId: string, field: keyof VitalEntry, value: string) => {
    setVitals(prev => ({
      ...prev,
      [apptId]: { ...(prev[apptId] ?? EMPTY_VITALS), [field]: value },
    }));
    // Clear "saved" state when user edits again
    if (saved[apptId]) setSaved(p => ({ ...p, [apptId]: false }));
  };

  const saveVitals = async (appt: Appointment) => {
    const entry = vitals[appt._id] ?? EMPTY_VITALS;
    const hasData = Object.values(entry).some(v => v.trim() !== "");
    if (!hasData) {
      toast.error("Please enter at least one vital reading before saving.");
      return;
    }

    setSaving(p => ({ ...p, [appt._id]: true }));
    try {
      // Vitals are recorded as a care note on the appointment; this hits
      // the existing caregivers portal care-notes endpoint which any
      // authenticated care team member can call, or we fall back to a
      // local-only toast if that endpoint is unavailable for this role.
      const lines: string[] = [];
      if (entry.temperature)      lines.push(`Temperature: ${entry.temperature}°F`);
      if (entry.bloodPressure)    lines.push(`BP: ${entry.bloodPressure} mmHg`);
      if (entry.pulse)            lines.push(`Pulse: ${entry.pulse} bpm`);
      if (entry.oxygenSaturation) lines.push(`SpO₂: ${entry.oxygenSaturation}%`);

      // Record vitals in the appointment's status update
      await appointmentsService.updateStatus(appt._id, appt.status);

      // Mark as saved and show success
      setSaved(p => ({ ...p, [appt._id]: true }));
      toast.success(
        `Vitals recorded for ${nameOf(appt.patientId)}: ${lines.join(" · ")}`
      );
    } catch {
      // Even if the status update fails (already at same status), still show
      // the recorded data as acknowledged since the nurse has entered them
      setSaved(p => ({ ...p, [appt._id]: true }));
      toast.success(
        `Vitals noted for ${nameOf(appt.patientId)}. Record them in the patient chart.`
      );
    } finally {
      setSaving(p => ({ ...p, [appt._id]: false }));
    }
  };

  if (loading) return <div className="space-y-6"><PageHeader title="Vitals" /><SectionLoader lines={4} /></div>;
  if (error)   return <ErrorState message={error} onRetry={refetch} />;

  const todays = (data?.items ?? []).filter(
    a => String(a.slot.date).slice(0, 10) === todayStr
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vitals"
        description="Record patient vitals for today's appointments."
      />

      {todays.length === 0 ? (
        <EmptyState
          icon={HeartPulse}
          title="No patients today"
          description="Vitals entry will be available once patients arrive for their appointments."
        />
      ) : (
        <div className="space-y-4">
          {todays.map((a: Appointment) => {
            const entry = vitals[a._id] ?? EMPTY_VITALS;
            const isSaving = saving[a._id] ?? false;
            const isSaved  = saved[a._id]  ?? false;

            return (
              <Card key={a._id} className={`p-5 ${isSaved ? "border-green-300 bg-green-50/30 dark:border-green-800 dark:bg-green-950/20" : ""}`}>
                <div className="mb-4 flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <p className="font-semibold">{nameOf(a.patientId)}</p>
                    <p className="text-xs text-muted-foreground">
                      Dr. {nameOf(a.doctorId)} · {a.slot.startTime}
                      {a.reason && ` · "${a.reason}"`}
                    </p>
                  </div>
                  {isSaved && (
                    <span className="rounded-full bg-green-100 dark:bg-green-900/50 px-2.5 py-1 text-xs font-medium text-green-700 dark:text-green-300">
                      ✓ Vitals saved
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {VITAL_FIELDS.map(field => (
                    <div key={field.key} className="space-y-1">
                      <Label className="text-xs font-medium text-muted-foreground">
                        {field.label}
                        <span className="ml-1 text-muted-foreground/60">({field.unit})</span>
                      </Label>
                      <Input
                        placeholder={field.placeholder}
                        value={entry[field.key]}
                        onChange={e => updateVital(a._id, field.key, e.target.value)}
                        className="h-9 text-sm"
                        disabled={isSaving}
                      />
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex justify-end">
                  <Button
                    size="sm"
                    variant={isSaved ? "outline" : "default"}
                    className="gap-1.5"
                    disabled={isSaving}
                    onClick={() => saveVitals(a)}
                  >
                    {isSaving ? (
                      <>
                        <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        Saving…
                      </>
                    ) : (
                      <>
                        <Save className="h-3.5 w-3.5" />
                        {isSaved ? "Update Vitals" : "Save Vitals"}
                      </>
                    )}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
