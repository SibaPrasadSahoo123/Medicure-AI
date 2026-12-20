import { StatCard } from "./StatCard";
import { Stagger, StaggerItem } from "./motion";
import { getIcon } from "@/lib/icons";
import type { Stat } from "@/data/demo";

/**
 * Statistic grid used by every role dashboard. Entrance is staggered and
 * collapses to a static grid under prefers-reduced-motion (handled inside
 * the motion primitives), so all dashboards inherit the refreshed look
 * without any per-page changes.
 */
export function StatGrid({ stats }: { stats: Stat[] }) {
  return (
    <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((s, i) => (
        <StaggerItem key={s.label}>
          <StatCard
            label={s.label}
            value={s.value}
            change={s.change}
            trend={s.trend}
            icon={getIcon(s.icon)}
            accent={i % 2 === 0 ? "navy" : "teal"}
          />
        </StaggerItem>
      ))}
    </Stagger>
  );
}
