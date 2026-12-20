/**
 * PatientHealthAnalytics — vital-sign trend charts.
 *
 * Displays interactive Recharts line charts for each metric that has at least
 * one recorded value. Charts only appear when real data exists — no dummy
 * values are ever substituted or invented.
 */
import { useMemo, useState } from "react";
import {
  Activity, Droplets, HeartPulse, Thermometer, Weight, Wind, Zap,
} from "lucide-react";
import {
  CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts";
import { PageHeader }   from "@/components/shared/PageHeader";
import { Card }         from "@/components/ui/card";
import { Skeleton }     from "@/components/ui/skeleton";
import { FadeIn }       from "@/components/shared/motion";
import { ErrorState }   from "@/components/shared/ErrorState";
import { EmptyState }   from "@/components/shared/EmptyState";
import { useApi }       from "@/hooks/useApi";
import { vitalsService } from "@/services/resources";
import type { Vitals }   from "@/types";
import { formatDate }    from "@/lib/format";

// ── Date-range options ────────────────────────────────────────────────────────

type Range = "7d" | "30d" | "90d" | "180d" | "1y" | "all";

const RANGES: { key: Range; label: string; days?: number }[] = [
  { key: "7d",   label: "7 days",   days: 7 },
  { key: "30d",  label: "30 days",  days: 30 },
  { key: "90d",  label: "3 months", days: 90 },
  { key: "180d", label: "6 months", days: 180 },
  { key: "1y",   label: "1 year",   days: 365 },
  { key: "all",  label: "All time" },
];

function rangeToParams(r: Range): Record<string, string> {
  const item = RANGES.find(x => x.key === r);
  if (!item?.days) return {};
  const from = new Date(Date.now() - item.days * 86400000).toISOString();
  return { from };
}

// ── Chart config ─────────────────────────────────────────────────────────────

interface ChartConfig {
  key: keyof Vitals;
  key2?: keyof Vitals;         // second line, e.g. diastolic
  label: string;
  unit: string;
  color: string;
  color2?: string;
  icon: React.ElementType;
  refLineMin?: number;
  refLineMax?: number;
  refLineMin2?: number;
  refLineMax2?: number;
}

const CHART_CONFIGS: ChartConfig[] = [
  {
    key: "bloodPressureSystolic", key2: "bloodPressureDiastolic",
    label: "Blood Pressure",
    unit: "mmHg",
    color: "#1769AA", color2: "#16B8A6",
    icon: Activity,
    refLineMin: 90, refLineMax: 140,
    refLineMin2: 60, refLineMax2: 90,
  },
  {
    key: "heartRate",
    label: "Heart Rate",
    unit: "bpm",
    color: "#E05260",
    icon: HeartPulse,
    refLineMin: 60, refLineMax: 100,
  },
  {
    key: "oxygenSaturation",
    label: "Oxygen Saturation (SpO₂)",
    unit: "%",
    color: "#16B8A6",
    icon: Wind,
    refLineMin: 95,
  },
  {
    key: "temperature",
    label: "Body Temperature",
    unit: "°C",
    color: "#F97316",
    icon: Thermometer,
    refLineMin: 36.1, refLineMax: 37.2,
  },
  {
    key: "bloodGlucose",
    label: "Blood Glucose",
    unit: "mg/dL",
    color: "#8B5CF6",
    icon: Droplets,
    refLineMin: 70, refLineMax: 140,
  },
  {
    key: "weightKg",
    label: "Weight",
    unit: "kg",
    color: "#0E8276",
    icon: Weight,
  },
  {
    key: "bmi",
    label: "BMI",
    unit: "",
    color: "#1769AA",
    icon: Zap,
    refLineMin: 18.5, refLineMax: 24.9,
  },
];

// ── Single chart card ────────────────────────────────────────────────────────

function VitalChart({ cfg, data }: { cfg: ChartConfig; data: Vitals[] }) {
  const Icon = cfg.icon;
  const latest = data[data.length - 1];
  const latestVal = latest ? latest[cfg.key] as number | undefined : undefined;
  const latestVal2 = (cfg.key2 && latest) ? latest[cfg.key2] as number | undefined : undefined;

  const chartData = data.map(v => ({
    date:   formatDate(v.recordedAt ?? v.createdAt),
    value:  v[cfg.key] as number | undefined,
    value2: cfg.key2 ? (v[cfg.key2] as number | undefined) : undefined,
  })).filter(d => d.value !== undefined || d.value2 !== undefined);

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center gap-3">
        <div className="rounded-xl p-2.5" style={{ background: `${cfg.color}18`, color: cfg.color }}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-semibold">{cfg.label}</p>
          {latestVal !== undefined && (
            <p className="text-xs text-muted-foreground">
              Latest: <span className="font-medium tabular-nums text-foreground">
                {latestVal}{cfg.key2 && latestVal2 !== undefined ? `/${latestVal2}` : ""} {cfg.unit}
              </span>
              <span className="ml-1.5 text-muted-foreground">· {formatDate(latest?.recordedAt ?? latest?.createdAt)}</span>
            </p>
          )}
        </div>
      </div>

      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.6} vertical={false} />
          <XAxis
            dataKey="date"
            tickLine={false} axisLine={false}
            fontSize={11} tick={{ fill: "hsl(var(--muted-foreground))" }}
            interval="preserveStartEnd"
          />
          <YAxis
            tickLine={false} axisLine={false}
            fontSize={11} tick={{ fill: "hsl(var(--muted-foreground))" }}
            domain={["auto", "auto"]}
          />
          <Tooltip
            contentStyle={{
              borderRadius: "0.625rem",
              border: "1px solid hsl(var(--border))",
              background: "hsl(var(--card))",
              color: "hsl(var(--card-foreground))",
              fontSize: "0.75rem",
            }}
            formatter={(val: number, name: string) =>
              [`${val} ${cfg.unit}`, name === "value" ? cfg.label : (cfg.key2 as string)]
            }
          />
          {/* Normal-range reference bands */}
          {cfg.refLineMin !== undefined && (
            <ReferenceLine y={cfg.refLineMin} stroke={cfg.color} strokeDasharray="4 2" strokeOpacity={0.4} />
          )}
          {cfg.refLineMax !== undefined && (
            <ReferenceLine y={cfg.refLineMax} stroke={cfg.color} strokeDasharray="4 2" strokeOpacity={0.4} />
          )}
          {cfg.refLineMin2 !== undefined && (
            <ReferenceLine y={cfg.refLineMin2} stroke={cfg.color2!} strokeDasharray="4 2" strokeOpacity={0.4} />
          )}
          {cfg.refLineMax2 !== undefined && (
            <ReferenceLine y={cfg.refLineMax2} stroke={cfg.color2!} strokeDasharray="4 2" strokeOpacity={0.4} />
          )}
          <Line
            type="monotone" dataKey="value"
            stroke={cfg.color} strokeWidth={2.5} dot={data.length <= 20}
            name={cfg.label}
            connectNulls={false}
          />
          {cfg.key2 && (
            <Line
              type="monotone" dataKey="value2"
              stroke={cfg.color2!} strokeWidth={2.5} dot={data.length <= 20}
              name={cfg.key2 as string}
              connectNulls={false}
              strokeDasharray="6 2"
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </Card>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function PatientHealthAnalytics() {
  const [range, setRange] = useState<Range>("90d");

  const params: Record<string, unknown> = { limit: 500, ...rangeToParams(range) };

  const { data, loading, error, refetch } = useApi(
    () => vitalsService.list(params),
    [range]
  );

  const records: Vitals[] = useMemo(() => data?.items ?? [], [data]);

  // Only show charts for metrics that have at least one value.
  const activeCharts = useMemo(
    () => CHART_CONFIGS.filter(cfg =>
      records.some(r => r[cfg.key] !== undefined && r[cfg.key] !== null)
    ),
    [records]
  );

  return (
    <div className="space-y-8">
      <FadeIn>
        <PageHeader
          title="Health Analytics"
          description="Your vital-sign trends over time. All readings come from verified records — no data is fabricated."
        />
      </FadeIn>

      {/* Date-range selector */}
      <FadeIn>
        <div className="flex flex-wrap gap-2">
          {RANGES.map(r => (
            <button
              key={r.key}
              onClick={() => setRange(r.key)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${
                range === r.key
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:bg-muted/50"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </FadeIn>

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-72 rounded-xl" />)}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : activeCharts.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No vital-sign data yet"
          description="Your health charts will appear here once a nurse, doctor or you have recorded vital signs. Contact your care team to get started."
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {activeCharts.map(cfg => (
            <FadeIn key={cfg.key as string}>
              <VitalChart cfg={cfg} data={records} />
            </FadeIn>
          ))}
        </div>
      )}

      {/* Summary of latest readings */}
      {records.length > 0 && (() => {
        const latest = [...records].sort((a, b) =>
          new Date(b.recordedAt ?? 0).getTime() - new Date(a.recordedAt ?? 0).getTime()
        )[0];
        return (
          <FadeIn>
            <Card className="p-5">
              <h3 className="mb-3 text-sm font-semibold">Latest vital readings</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { key: "bloodPressureSystolic", label: "Systolic BP",   unit: "mmHg" },
                  { key: "heartRate",             label: "Heart rate",    unit: "bpm" },
                  { key: "oxygenSaturation",      label: "SpO₂",          unit: "%" },
                  { key: "temperature",           label: "Temperature",   unit: "°C" },
                  { key: "bloodGlucose",          label: "Blood glucose", unit: "mg/dL" },
                  { key: "weightKg",              label: "Weight",        unit: "kg" },
                  { key: "bmi",                   label: "BMI",           unit: "" },
                ].filter(f => latest[f.key as keyof Vitals] !== undefined).map(f => (
                  <div key={f.key} className="rounded-xl border border-border bg-muted/20 px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{f.label}</p>
                    <p className="mt-0.5 text-lg font-bold tabular-nums">
                      {latest[f.key as keyof Vitals] as number}
                      {f.unit && <span className="ml-1 text-xs font-normal text-muted-foreground">{f.unit}</span>}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {formatDate(latest.recordedAt ?? latest.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          </FadeIn>
        );
      })()}
    </div>
  );
}
