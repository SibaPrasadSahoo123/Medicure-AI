import { ArrowDownRight, ArrowUpRight, LucideIcon, Minus } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { CountUpValue } from "./motion";

interface StatCardProps {
  label: string;
  value: string;
  change?: string;
  trend?: "up" | "down" | "neutral";
  icon: LucideIcon;
  accent?: "navy" | "teal";
}

const accentMap = {
  navy: "bg-primary/10 text-primary ring-1 ring-inset ring-primary/10",
  teal: "bg-secondary/10 text-secondary ring-1 ring-inset ring-secondary/15",
};

/**
 * Animated statistic card: count-up numeric value, hover lift, and a soft
 * accent wash along the top edge. All motion is disabled under
 * prefers-reduced-motion.
 */
export function StatCard({
  label,
  value,
  change,
  trend = "neutral",
  icon: Icon,
  accent = "navy",
}: StatCardProps) {
  const reduced = useReducedMotion();
  const TrendIcon =
    trend === "up" ? ArrowUpRight : trend === "down" ? ArrowDownRight : Minus;
  const trendColor =
    trend === "up"
      ? "text-emerald-600"
      : trend === "down"
      ? "text-red-600"
      : "text-muted-foreground";

  const body = (
    <>
      <div
        aria-hidden
        className={cn(
          "absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-transparent to-transparent",
          accent === "teal"
            ? "via-secondary/60"
            : "via-primary/60"
        )}
      />
      <div className="flex items-start justify-between p-5">
        <div className="space-y-1">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold tracking-tight text-foreground">
            <CountUpValue value={value} />
          </p>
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
    </>
  );

  if (reduced) {
    return (
      <Card className="relative overflow-hidden border-border/70 shadow-card">
        {body}
      </Card>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-30px" }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      whileHover={{ y: -4 }}
    >
      <Card className="relative overflow-hidden border-border/70 shadow-card transition-shadow duration-300 hover:shadow-card-hover">
        {body}
      </Card>
    </motion.div>
  );
}
