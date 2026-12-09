import { ArrowDownRight, ArrowUpRight, LucideIcon, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

interface StatCardProps {
  label: string;
  value: string;
  change?: string;
  trend?: "up" | "down" | "neutral";
  icon: LucideIcon;
  accent?: "navy" | "teal";
}

const accentMap = {
  navy: "bg-primary/10 text-primary",
  teal: "bg-secondary/10 text-secondary",
};

export function StatCard({
  label,
  value,
  change,
  trend = "neutral",
  icon: Icon,
  accent = "navy",
}: StatCardProps) {
  const TrendIcon =
    trend === "up" ? ArrowUpRight : trend === "down" ? ArrowDownRight : Minus;
  const trendColor =
    trend === "up"
      ? "text-emerald-600"
      : trend === "down"
      ? "text-red-600"
      : "text-muted-foreground";

  return (
    <Card className="overflow-hidden transition-shadow hover:shadow-card-hover">
      <div className="flex items-start justify-between p-5">
        <div className="space-y-1">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold tracking-tight text-foreground">{value}</p>
          {change && (
            <p className={cn("flex items-center gap-1 text-xs font-medium", trendColor)}>
              <TrendIcon className="h-3.5 w-3.5" />
              {change}
            </p>
          )}
        </div>
        <div className={cn("rounded-xl p-2.5", accentMap[accent])}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Card>
  );
}
