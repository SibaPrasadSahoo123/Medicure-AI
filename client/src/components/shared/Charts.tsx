/**
 * Medicure AI — Recharts chart components.
 * Charts are driven entirely by real backend data passed via `data` prop.
 * The "Demo" label was removed: these components display whatever data
 * the calling dashboard provides, nothing is fabricated here.
 */
import {
  Area, AreaChart, Bar, BarChart, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid,
} from "recharts";
import { Card } from "@/components/ui/card";
import type { ChartPoint } from "@/data/demo";

const NAVY = "hsl(215 68% 17%)";
const TEAL = "hsl(174 72% 32%)";
const TEAL_LIGHT = "hsl(174 60% 50%)";

const tooltipStyle = {
  borderRadius: "0.625rem",
  border: "1px solid hsl(var(--border))",
  background: "hsl(var(--card))",
  color: "hsl(var(--card-foreground))",
  fontSize: "0.75rem",
  boxShadow: "0 4px 16px -4px rgba(0,0,0,0.12)",
};

/** Optional wrapper adding a header above a chart. */
export function ChartCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="p-5">
      <div className="mb-4 space-y-0.5">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {children}
    </Card>
  );
}

export function TrendAreaChart({ data, title, subtitle }: { data: ChartPoint[]; title: string; subtitle?: string }) {
  return (
    <ChartCard title={title} subtitle={subtitle}>
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor={NAVY} stopOpacity={0.35} />
              <stop offset="95%" stopColor={NAVY} stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor={TEAL} stopOpacity={0.35} />
              <stop offset="95%" stopColor={TEAL} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.6} vertical={false} />
          <XAxis
            dataKey="label" tickLine={false} axisLine={false}
            fontSize={11} stroke="hsl(var(--muted-foreground))"
            tick={{ fill: "hsl(var(--muted-foreground))" }}
          />
          <YAxis
            tickLine={false} axisLine={false}
            fontSize={11} stroke="hsl(var(--muted-foreground))"
            tick={{ fill: "hsl(var(--muted-foreground))" }}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Area type="monotone" dataKey="value"  stroke={NAVY} strokeWidth={2.5} fill="url(#g1)" dot={false} name="Total" />
          <Area type="monotone" dataKey="value2" stroke={TEAL} strokeWidth={2.5} fill="url(#g2)" dot={false} name="Completed" />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function CategoryBarChart({ data, title, subtitle }: { data: ChartPoint[]; title: string; subtitle?: string }) {
  return (
    <ChartCard title={title} subtitle={subtitle}>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.6} vertical={false} />
          <XAxis
            dataKey="label" tickLine={false} axisLine={false}
            fontSize={11} stroke="hsl(var(--muted-foreground))"
            tick={{ fill: "hsl(var(--muted-foreground))" }}
          />
          <YAxis
            tickLine={false} axisLine={false}
            fontSize={11} stroke="hsl(var(--muted-foreground))"
            tick={{ fill: "hsl(var(--muted-foreground))" }}
          />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "hsl(var(--muted))" }} />
          <Bar dataKey="value" radius={[7, 7, 0, 0]} fill={TEAL} name="Count" />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

const DONUT_COLORS = [
  NAVY, TEAL, TEAL_LIGHT,
  "hsl(215 68% 35%)", "hsl(215 30% 55%)", "hsl(174 72% 25%)",
];

export function DonutChart({ data, title, subtitle }: { data: ChartPoint[]; title: string; subtitle?: string }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <ChartCard title={title} subtitle={subtitle}>
      <div className="relative">
        <ResponsiveContainer width="100%" height={200}>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              innerRadius={58}
              outerRadius={88}
              paddingAngle={3}
              startAngle={90}
              endAngle={-270}
            >
              {data.map((_, i) => (
                <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
        {/* Centre total */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold tabular-nums text-foreground">{total}</span>
          <span className="text-xs text-muted-foreground">total</span>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {data.map((d, i) => (
          <div key={d.label} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
            <span className="truncate">{d.label}</span>
            <span className="ml-auto font-semibold text-foreground">{d.value}</span>
          </div>
        ))}
      </div>
    </ChartCard>
  );
}
