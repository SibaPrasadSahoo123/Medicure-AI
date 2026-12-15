import { useState, useMemo } from "react";
import {
  Download, ExternalLink, FileText, HeartPulse,
  Image, Mic, Search, Sparkles, Upload, X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { useApi } from "@/hooks/useApi";
import { patientsService } from "@/services/resources";
import { formatDate } from "@/lib/format";

type RecordItem = {
  _id: string;
  type: string;
  title?: string;
  fileUrl?: string;
  createdAt?: string;
  isAiGenerated?: boolean;
  approvedByPatient?: boolean;
  doctorApproved?: boolean;
};

// ── Type config ───────────────────────────────────────────────────────────────

const TYPE_CONFIG: Record<
  string,
  { icon: React.ElementType; label: string; headerBg: string; iconColor: string; badgeColor: string }
> = {
  report:         { icon: FileText,   label: "Lab Report",     headerBg: "bg-blue-50",    iconColor: "text-blue-600",    badgeColor: "border-blue-200 bg-blue-50 text-blue-700"   },
  prescription:   { icon: FileText,   label: "Prescription",   headerBg: "bg-purple-50",  iconColor: "text-purple-600",  badgeColor: "border-purple-200 bg-purple-50 text-purple-700" },
  health_reading: { icon: HeartPulse, label: "Health Reading", headerBg: "bg-rose-50",    iconColor: "text-rose-600",    badgeColor: "border-rose-200 bg-rose-50 text-rose-700"   },
  voice_note:     { icon: Mic,        label: "Voice Note",     headerBg: "bg-amber-50",   iconColor: "text-amber-600",   badgeColor: "border-amber-200 bg-amber-50 text-amber-700" },
  ai_summary:     { icon: Sparkles,   label: "AI Summary",     headerBg: "bg-teal-50",    iconColor: "text-teal-600",    badgeColor: "border-teal-200 bg-teal-50 text-teal-700"   },
  photo:          { icon: Image,      label: "Photo",          headerBg: "bg-green-50",   iconColor: "text-green-600",   badgeColor: "border-green-200 bg-green-50 text-green-700" },
};
const DEFAULT_CFG = TYPE_CONFIG.report;

const TYPE_FILTERS = ["all", "report", "prescription", "health_reading", "voice_note", "ai_summary", "photo"];

// ── Component ─────────────────────────────────────────────────────────────────

export default function PatientRecords() {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const { data: profileData, loading: profileLoading } = useApi(
    () => patientsService.me(), []
  );

  const { data: recordsData, loading: recordsLoading, error, refetch } = useApi<{ items: RecordItem[] }>(
    async () => {
      if (!profileData?.patient) return { items: [] };
      const r = await patientsService.records(profileData.patient._id);
      return r as unknown as { items: RecordItem[] };
    },
    [profileData?.patient?._id]
  );

  const loading  = profileLoading || recordsLoading;
  const records  = recordsData?.items ?? [];

  const filtered = useMemo(() => {
    let r = filter === "all" ? records : records.filter(rec => rec.type === filter);
    if (search.trim()) {
      const q = search.toLowerCase();
      r = r.filter(rec =>
        (rec.title ?? "").toLowerCase().includes(q) ||
        (TYPE_CONFIG[rec.type]?.label ?? rec.type).toLowerCase().includes(q)
      );
    }
    return r;
  }, [records, filter, search]);

  // Type counts for filter pills
  const typeCounts = useMemo(() => {
    const c: Record<string, number> = { all: records.length };
    records.forEach(r => { c[r.type] = (c[r.type] ?? 0) + 1; });
    return c;
  }, [records]);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Medical Records" />
        <div className="flex gap-2">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-8 w-24 rounded-full" />)}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-44 rounded-xl" />)}
        </div>
      </div>
    );
  }

  if (error) return <ErrorState message={error} onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Medical Records"
        description={`${records.length} document${records.length !== 1 ? "s" : ""} in your health vault.`}
        actions={
          <Button asChild>
            <Link to="/app/patient/ai-upload">
              <Upload className="h-4 w-4" /> Upload Document
            </Link>
          </Button>
        }
      />

      {/* Search + filter row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search records…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 pr-9"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {TYPE_FILTERS.map(t => {
            const count = typeCounts[t] ?? 0;
            if (t !== "all" && count === 0) return null;
            return (
              <button
                key={t}
                onClick={() => setFilter(t)}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                  filter === t
                    ? "border-primary bg-primary text-white shadow-sm"
                    : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                }`}
              >
                {t === "all" ? "All" : (TYPE_CONFIG[t]?.label ?? t)}
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  filter === t ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={search ? "No records match your search" : "No records found"}
          description={
            search
              ? "Try a different search term."
              : filter === "all"
              ? "Upload documents from the AI Summary page to see them here."
              : `No ${TYPE_CONFIG[filter]?.label ?? filter} records yet.`
          }
          action={
            !search && (
              <Button asChild>
                <Link to="/app/patient/ai-upload">
                  <Upload className="h-4 w-4" /> Upload Document
                </Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(rec => <RecordCard key={rec._id} record={rec} />)}
        </div>
      )}
    </div>
  );
}

// ── Record card ───────────────────────────────────────────────────────────────

function RecordCard({ record: rec }: { record: RecordItem }) {
  const cfg  = TYPE_CONFIG[rec.type] ?? DEFAULT_CFG;
  const Icon = cfg.icon;
  const fileBase = "http://localhost:5000";

  return (
    <Card className="group overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      {/* Coloured header strip */}
      <div className={`flex items-center gap-2.5 border-b border-border px-4 py-3 ${cfg.headerBg}`}>
        <div className="rounded-lg bg-white/60 p-1.5 backdrop-blur-sm">
          <Icon className={`h-4 w-4 ${cfg.iconColor}`} />
        </div>
        <span className={`text-xs font-semibold ${cfg.iconColor}`}>{cfg.label}</span>
        {rec.isAiGenerated && (
          <span className="ml-auto rounded-full border border-teal-200 bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-teal-700">
            AI
          </span>
        )}
      </div>

      {/* Body */}
      <div className="p-4 space-y-3">
        <p className="line-clamp-2 text-sm font-semibold leading-snug">
          {rec.title || "Medical Record"}
        </p>

        <p className="text-xs text-muted-foreground">
          {rec.createdAt ? formatDate(rec.createdAt) : "—"}
        </p>

        {/* Status badges */}
        {(rec.approvedByPatient || rec.doctorApproved) && (
          <div className="flex flex-wrap gap-1.5">
            {rec.approvedByPatient && (
              <Badge variant="success" className="text-[10px]">Patient approved</Badge>
            )}
            {rec.doctorApproved && (
              <Badge variant="default" className="text-[10px]">Doctor approved</Badge>
            )}
          </div>
        )}

        {/* Actions */}
        {rec.fileUrl && (
          <div className="flex gap-2 pt-1">
            <a
              href={`${fileBase}${rec.fileUrl}`}
              target="_blank"
              rel="noreferrer"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/40 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
            >
              <ExternalLink className="h-3.5 w-3.5" /> View
            </a>
            <a
              href={`${fileBase}${rec.fileUrl}`}
              download
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/40 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-teal-400/40 hover:bg-teal-50 hover:text-teal-700"
            >
              <Download className="h-3.5 w-3.5" /> Download
            </a>
          </div>
        )}

        {rec.type === "ai_summary" && !rec.fileUrl && (
          <Link
            to="/app/patient/ai-summary"
            className="flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 py-2 px-3 text-xs font-medium text-teal-700 transition-colors hover:bg-teal-100"
          >
            <Sparkles className="h-3.5 w-3.5" /> Review AI Summary
          </Link>
        )}
      </div>
    </Card>
  );
}
