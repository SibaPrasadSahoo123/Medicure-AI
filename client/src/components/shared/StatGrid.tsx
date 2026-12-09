import { StatCard } from "./StatCard";
import { getIcon } from "@/lib/icons";
import type { Stat } from "@/data/demo";

export function StatGrid({ stats }: { stats: Stat[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((s, i) => (
        <StatCard
          key={s.label}
          label={s.label}
          value={s.value}
          change={s.change}
          trend={s.trend}
          icon={getIcon(s.icon)}
          accent={i % 2 === 0 ? "navy" : "teal"}
        />
      ))}
    </div>
  );
}
