import { useState } from "react";
import { Download, FileText, HeartPulse, Image, Mic, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { useApi } from "@/hooks/useApi";
import { patientsService } from "@/services/resources";
import { formatDate } from "@/lib/format";
import type { } from "@/types";

type RecordItem = { _id: string; type: string; title?: string; fileUrl?: string; createdAt?: string; isAiGenerated?: boolean; approvedByPatient?: boolean; doctorApproved?: boolean };

const TYPE_CONFIG: Record<string, { icon: typeof FileText; label: string; color: string }> = {
  report:        { icon: FileText,    label: "Lab Report",     color: "bg-blue-50 text-blue-700 border-blue-200" },
  prescription:  { icon: FileText,    label: "Prescription",   color: "bg-purple-50 text-purple-700 border-purple-200" },
  health_reading:{ icon: HeartPulse,  label: "Health Reading", color: "bg-rose-50 text-rose-700 border-rose-200" },
  voice_note:    { icon: Mic,         label: "Voice Note",     color: "bg-amber-50 text-amber-700 border-amber-200" },
  ai_summary:    { icon: Sparkles,    label: "AI Summary",     color: "bg-secondary/10 text-secondary border-secondary/30" },
  photo:         { icon: Image,       label: "Photo",          color: "bg-green-50 text-green-700 border-green-200" },
};

const TYPES = ["all", "report", "prescription", "health_reading", "voice_note", "ai_summary", "photo"];

export default function PatientRecords() {
  const [filter, setFilter] = useState("all");

  const { data: profileData, loading: profileLoading } = useApi(
    () => patientsService.me(),
    []
  );

  const { data: recordsData, loading: recordsLoading, error, refetch } = useApi<{ items: RecordItem[] }>(
    async () => {
      if (!profileData?.patient) return { items: [] };
      const r = await patientsService.records(profileData.patient._id);
      return r as unknown as { items: RecordItem[] };
    },
    [profileData?.patient?._id]
  );

  const loading = profileLoading || recordsLoading;
  const records = recordsData?.items ?? [];
  const filtered = filter === "all" ? records : records.filter(r => r.type === filter);

  if (loading) return (
    <div className="space-y-6">
      <PageHeader title="My Medical Records" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-28 rounded-xl" />)}
      </div>
    </div>
  );

  if (error) return <ErrorState message={error} onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader title="My Medical Records" description="All your uploaded documents, reports and AI summaries." />

      {/* Type filter tabs */}
      <div className="flex flex-wrap gap-2">
        {TYPES.map(t => (
          <button
            key={t}
            onClick={() => setFilter(t)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium capitalize transition-colors ${
              filter === t
                ? "border-primary bg-primary text-white"
                : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
            }`}
          >
            {t === "all" ? `All (${records.length})` : TYPE_CONFIG[t]?.label ?? t}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No records found"
          description={filter === "all"
            ? "Upload documents from the AI Summary page to see them here."
            : `No ${TYPE_CONFIG[filter]?.label ?? filter} records yet.`}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(rec => {
            const cfg = TYPE_CONFIG[rec.type] ?? TYPE_CONFIG.report;
            const Icon = cfg.icon;
            return (
              <Card key={rec._id} className="overflow-hidden hover:shadow-card-hover transition-shadow">
                <div className={`flex items-center gap-3 border-b border-border px-4 py-3 ${cfg.color} bg-opacity-30`}>
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="text-xs font-semibold">{cfg.label}</span>
                </div>
                <div className="p-4 space-y-2">
                  <p className="font-semibold text-sm line-clamp-2">{rec.title || "Medical Record"}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(rec.createdAt)}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {rec.isAiGenerated && <Badge variant="secondary" className="text-xs">AI-generated</Badge>}
                    {rec.approvedByPatient && <Badge variant="success" className="text-xs">Patient approved</Badge>}
                    {rec.doctorApproved && <Badge variant="default" className="text-xs">Doctor approved</Badge>}
                  </div>
                  {rec.fileUrl && (
                    <a
                      href={`http://localhost:5000${rec.fileUrl}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                    >
                      <Download className="h-3.5 w-3.5" /> View file
                    </a>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
