/**
 * GeminiAnalysisCard — renders the schema-validated structured output of the
 * Gemini symptom-analysis engine with the required A–J clinical sections.
 *
 * Shared by the patient AI hub, the patient review page and the doctor review
 * page so the three surfaces never diverge.
 */
import {
  Activity, AlertTriangle, Bot, CheckCircle2, ClipboardList, Clock,
  FileWarning, HeartPulse, ListChecks, MessageSquare, Pill, Sparkles, Stethoscope,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { AiReviewStatus, GeminiAnalysis } from "@/types/ai";

const URGENCY_BADGE: Record<GeminiAnalysis["urgencyLevel"], { label: string; variant: "default" | "warning" | "danger" }> = {
  routine:      { label: "Routine triage aid",      variant: "default" },
  prompt_review:{ label: "Prompt doctor review",   variant: "warning" },
  emergency:    { label: "Urgent medical assessment advised", variant: "danger" },
};

const STATUS_BADGE: Record<AiReviewStatus, { label: string; variant: "secondary" | "success" | "danger" }> = {
  pending_review: { label: "Pending doctor review", variant: "secondary" },
  under_review:   { label: "Under doctor review",    variant: "secondary" },
  approved:       { label: "Doctor approved",        variant: "success" },
  rejected:       { label: "Doctor requested corrections", variant: "danger" },
};

function Section({
  icon: Icon, heading, items, tone = "default",
}: {
  icon: React.ElementType;
  heading: string;
  items: string[];
  tone?: "default" | "warning" | "consideration";
}) {
  if (!items?.length) return null;
  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-muted-foreground">
        <Icon className="h-3.5 w-3.5" /> {heading}
      </p>
      <ul className={`space-y-1.5 rounded-xl border px-4 py-3 ${
        tone === "warning"
          ? "border-red-200 bg-red-50/60 dark:border-red-900/40 dark:bg-red-950/20"
          : tone === "consideration"
          ? "border-amber-200 bg-amber-50/50 dark:border-amber-900/40 dark:bg-amber-950/10"
          : "border-border bg-muted/30"
      }`}>
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2 text-sm">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-secondary" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function GeminiAnalysisCard({
  analysis,
  modelName,
  reviewStatus,
  showDoctorPendingBanner = true,
}: {
  analysis: GeminiAnalysis;
  modelName?: string;
  reviewStatus?: AiReviewStatus;
  showDoctorPendingBanner?: boolean;
}) {
  const urgency = URGENCY_BADGE[analysis.urgencyLevel] ?? URGENCY_BADGE.routine;
  const status  = reviewStatus ? STATUS_BADGE[reviewStatus] : null;

  return (
    <div className="space-y-5">
      {/* Identity banner */}
      <div className="flex flex-col gap-3 rounded-xl border border-secondary/40 bg-secondary/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-secondary/20 p-2 text-secondary">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-secondary">
              AI-Generated Summary — Pending Doctor Review
            </p>
            <p className="text-xs text-muted-foreground">
              {modelName ? `Gemini model: ${modelName} · ` : ""}
              Structured symptom assessment — not a diagnosis.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {status && <Badge variant={status.variant}>{status.label}</Badge>}
          <Badge variant={urgency.variant}>
            <Sparkles className="mr-1 h-3 w-3" /> {urgency.label}
          </Badge>
        </div>
      </div>

      {/* A. Chief complaint */}
      {analysis.chiefComplaint && (
        <Card className="p-4">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            <Stethoscope className="h-3.5 w-3.5" /> Chief Complaint
          </p>
          <p className="text-sm font-medium leading-relaxed">{analysis.chiefComplaint}</p>
        </Card>
      )}

      {/* B. Reported symptoms */}
      {analysis.symptoms?.length > 0 && (
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            <Activity className="h-3.5 w-3.5" /> Reported Symptoms
          </p>
          <div className="overflow-hidden rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2">Symptom</th>
                  <th className="px-4 py-2">Patient-reported detail</th>
                  <th className="px-4 py-2">Duration</th>
                  <th className="px-4 py-2">Severity</th>
                </tr>
              </thead>
              <tbody>
                {analysis.symptoms.map((s, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="px-4 py-2.5 font-medium">{s.name || "—"}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{s.description || "—"}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{s.duration ?? "Not stated"}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{s.severity ?? "Not stated"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* C. Symptom duration */}
      {analysis.symptomDuration && (
        <Card className="flex items-center gap-3 p-4">
          <Clock className="h-4 w-4 shrink-0 text-secondary" />
          <p className="text-sm"><span className="font-semibold">Symptom duration:</span> {analysis.symptomDuration}</p>
        </Card>
      )}

      {/* D + E. History / medications / observations */}
      <Section icon={HeartPulse} heading="Reported Medical History" items={analysis.reportedMedicalHistory} />
      <Section icon={Pill} heading="Reported Medications" items={analysis.reportedMedications} />
      <Section icon={ListChecks} heading="Relevant Observations" items={analysis.relevantObservations} />

      {/* F. Missing information */}
      <Section icon={FileWarning} heading="Missing Information" items={analysis.missingInformation} />

      {/* G. Possible clinical considerations — explicitly not diagnoses */}
      <Section
        icon={ClipboardList}
        heading="Possible Clinical Considerations (not diagnoses)"
        items={analysis.possibleClinicalConsiderations}
        tone="consideration"
      />
      <Section
        icon={MessageSquare}
        heading="Questions Your Doctor May Ask"
        items={analysis.doctorQuestions ?? []}
        tone="consideration"
      />

      {/* H. Warning signs */}
      <Section icon={AlertTriangle} heading="Warning Signs" items={analysis.warningSigns} tone="warning" />

      {/* I. Recommended next steps */}
      <Section icon={CheckCircle2} heading="Recommended Next Steps" items={analysis.recommendedNextSteps} />

      {/* J. Limitations + disclaimer */}
      <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 dark:border-amber-900/40 dark:bg-amber-950/10">
        {analysis.confidenceAndLimitations && (
          <p className="text-xs text-amber-800 dark:text-amber-300">
            <span className="font-semibold">AI limitations:</span> {analysis.confidenceAndLimitations}
          </p>
        )}
        <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
          {analysis.disclaimer}
        </p>
      </div>

      {showDoctorPendingBanner && (
        <p className="text-center text-xs text-muted-foreground">
          This summary becomes part of the clinical record only after a qualified doctor reviews and approves it.
        </p>
      )}
    </div>
  );
}
