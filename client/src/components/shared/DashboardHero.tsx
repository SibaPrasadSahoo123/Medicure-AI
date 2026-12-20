/**
 * DashboardHero — premium role-aware welcome banner.
 *
 * Used as the opening section of every role dashboard. Accepts role-specific
 * colour accents, tagline, action buttons and optional stat chips without
 * exposing any new state or API calls — it only receives computed values.
 *
 * All motion is disabled under prefers-reduced-motion (via the global
 * CSS utility that removes animation classes).
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

/** One "quick stat" chip displayed inline in the hero. */
export interface HeroStat {
  icon: React.ElementType;
  label: string;
  value: string;
  accentClass?: string;  // e.g. "text-teal-300"
}

/** A single CTA button in the hero. */
export interface HeroAction {
  label: string;
  to: string;
  icon: React.ElementType;
  variant?: "primary" | "outline";
}

export interface DashboardHeroProps {
  /** Name to greet, e.g. "Dr. Meera" or "Riya" */
  name: string;
  /** Short subtitle beneath the greeting */
  tagline: string;
  /** Small badge above the greeting, e.g. "Patient Portal" */
  roleBadge: string;
  /** Icon to show in the role badge */
  badgeIcon: React.ElementType;
  /** Up to 3 action buttons */
  actions?: HeroAction[];
  /** Up to 4 inline stat chips */
  stats?: HeroStat[];
  /** Optional extra content (e.g. the AI summary alert in PatientDashboard) */
  extra?: ReactNode;
  /** Override gradient class (defaults to navy→dark navy) */
  gradientClass?: string;
  /** Accent glow colour for the decorative circles (defaults to teal) */
  glowColor?: string;
  className?: string;
}

export function DashboardHero({
  name,
  tagline,
  roleBadge,
  badgeIcon: BadgeIcon,
  actions = [],
  stats = [],
  extra,
  gradientClass = "from-[#102A43] to-[#0D3251]",
  glowColor = "rgba(13,148,136,0.25)",
  className,
}: DashboardHeroProps) {
  const reduced = useReducedMotion();
  const firstName = name.split(" ")[0];

  const content = (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-primary/10 p-6 text-white sm:p-8",
        `bg-gradient-to-br ${gradientClass}`,
        className
      )}
      style={{
        backgroundImage:
          `radial-gradient(circle at 90% 10%, ${glowColor} 0%, transparent 50%),` +
          "radial-gradient(circle at 10% 90%, rgba(13,148,136,0.14) 0%, transparent 50%)",
      }}
    >
      {/* Decorative rings */}
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full border border-white/[0.05]" />
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full border border-white/[0.05]" />

      <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        {/* Left copy */}
        <div className="max-w-xl">
          {/* Role badge */}
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 backdrop-blur-sm">
            <BadgeIcon className="h-3.5 w-3.5 text-teal-300" />
            <span className="text-xs font-semibold tracking-wide text-teal-200">{roleBadge}</span>
          </div>

          {/* Greeting */}
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            {greeting()}, {firstName} 👋
          </h1>
          <p className="mt-1.5 text-sm text-white/60">{tagline}</p>

          {/* Inline stats chips */}
          {stats.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {stats.map((s) => (
                <div
                  key={s.label}
                  className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1 backdrop-blur-sm"
                >
                  <s.icon className={cn("h-3.5 w-3.5", s.accentClass ?? "text-teal-300")} />
                  <span className="text-xs font-medium text-white/85">
                    <span className="font-bold">{s.value}</span> {s.label}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Extra slot (AI summary alert etc.) */}
          {extra && <div className="mt-3">{extra}</div>}
        </div>

        {/* Action buttons */}
        {actions.length > 0 && (
          <div className="flex flex-wrap gap-2.5 sm:flex-nowrap">
            {actions.map((a, i) => {
              const Icon = a.icon;
              const isPrimary = a.variant === "primary" || (a.variant == null && i === 0);
              return (
                <Button
                  key={a.to}
                  asChild
                  variant={isPrimary ? "default" : "outline"}
                  className={
                    isPrimary
                      ? "bg-white font-semibold text-primary shadow-lg shadow-black/20 hover:bg-white/90"
                      : "border-white/20 bg-white/10 font-medium text-white hover:bg-white/20 hover:text-white"
                  }
                >
                  <Link to={a.to}>
                    <Icon className="h-4 w-4" />
                    {a.label}
                    {!isPrimary && <ArrowRight className="h-3.5 w-3.5" />}
                  </Link>
                </Button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  if (reduced) return content;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
    >
      {content}
    </motion.div>
  );
}
