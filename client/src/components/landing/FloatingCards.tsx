import { motion, useReducedMotion } from "framer-motion";
import {
  Activity, Bell, Bot, CalendarCheck, FileText, Lock, HeartPulse,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Glassmorphic healthcare cards that orbit the hero physician. Each card
 * floats on its own timing so the composition never looks mechanical.
 * Cards are absolutely positioned relative to the hero artwork column and
 * degrade gracefully on small screens (fewer cards shown).
 *
 * All motion stops under prefers-reduced-motion.
 */
function GlassCard({
  className,
  children,
  float,
}: {
  className?: string;
  children: React.ReactNode;
  float: { dy: number; dur: number; delay: number };
}) {
  const reduced = useReducedMotion();
  if (reduced) {
    return (
      <div
        className={cn(
          "absolute z-20 rounded-2xl border border-white/60 bg-white/75 p-3.5 shadow-card backdrop-blur-md",
          className
        )}
      >
        {children}
      </div>
    );
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: [0, float.dy, 0], scale: 1 }}
      transition={{
        opacity: { delay: float.delay, duration: 0.5 },
        scale: { delay: float.delay, duration: 0.5 },
        y: { delay: float.delay, duration: float.dur, repeat: Infinity, ease: "easeInOut" },
      }}
      className={cn(
        "absolute z-20 rounded-2xl border border-white/60 bg-white/75 p-3.5 shadow-card backdrop-blur-md",
        className
      )}
    >
      {children}
    </motion.div>
  );
}

function CardTitle({ icon: Icon, label, tone }: { icon: typeof Activity; label: string; tone: string }) {
  return (
    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B]">
      <Icon className={cn("h-3.5 w-3.5", tone)} />
      {label}
    </p>
  );
}

export function FloatingCards() {
  const reduced = useReducedMotion();

  return (
    <>
      {/* 1 · AI Health Analysis — top right */}
      <GlassCard className="right-0 top-6 w-44 sm:w-48" float={{ dy: -9, dur: 5.4, delay: 0.9 }}>
        <CardTitle icon={Bot} label="AI Health Analysis" tone="text-[#16B8A6]" />
        <p className="mt-1.5 text-sm font-bold text-[#142D4E]">Fever · Headache</p>
        <p className="text-[11px] text-[#64748B]">Draft summary · pending doctor review</p>
        <div className="mt-2 h-1.5 w-full rounded-full bg-[#1769AA]/10">
          <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-[#1769AA] to-[#16B8A6]" />
        </div>
      </GlassCard>

      {/* 2 · Upcoming Appointment — left middle */}
      <GlassCard className="-left-2 top-40 w-44 sm:left-0 sm:w-48" float={{ dy: 10, dur: 6.2, delay: 1.1 }}>
        <CardTitle icon={CalendarCheck} label="Upcoming Appointment" tone="text-[#1769AA]" />
        <p className="mt-1.5 text-sm font-bold text-[#142D4E]">Dr. Meera · Consultation</p>
        <p className="text-[11px] text-[#64748B]">Tomorrow · 10:30 AM · General</p>
      </GlassCard>

      {/* 3 · Heart Rate monitor — right lower, animated heartbeat */}
      <GlassCard className="right-2 top-[62%] w-40 sm:w-44" float={{ dy: -7, dur: 5.8, delay: 1.3 }}>
        <div className="flex items-center justify-between">
          <CardTitle icon={Activity} label="Heart Rate" tone="text-[#16B8A6]" />
          <motion.span
            animate={reduced ? {} : { scale: [1, 1.35, 1] }}
            transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
          >
            <HeartPulse className="h-4 w-4 text-[#E05260]" />
          </motion.span>
        </div>
        <p className="mt-1 text-lg font-bold tabular-nums text-[#142D4E]">
          72 <span className="text-xs font-semibold text-[#64748B]">bpm</span>
        </p>
        <svg viewBox="0 0 120 28" className="mt-1 h-7 w-full" aria-hidden>
          <path
            className="ecg-line"
            d="M0 16 H18 l6 -8 8 16 6 -8 H48 l6 -6 8 12 6 -6 H86 l6 -8 8 16 6 -8 H120"
            fill="none"
            stroke="#16B8A6"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </GlassCard>

      {/* 4 · Medical Report — lower left (hidden on small screens) */}
      <GlassCard className="bottom-6 left-0 hidden w-44 md:block" float={{ dy: 8, dur: 6.8, delay: 1.5 }}>
        <CardTitle icon={FileText} label="Medical Report" tone="text-[#1769AA]" />
        <p className="mt-1.5 text-sm font-bold text-[#142D4E]">Lab panel · verified</p>
        <p className="text-[11px] text-[#64748B]">Released to your doctor</p>
      </GlassCard>

      {/* 5 · Secure Records badge — bottom right */}
      <GlassCard
        className="bottom-2 right-4 hidden items-center gap-2 sm:flex"
        float={{ dy: -6, dur: 5.1, delay: 1.7 }}
      >
        <span className="rounded-xl bg-[#102A43] p-2">
          <Lock className="h-4 w-4 text-white" />
        </span>
        <div>
          <p className="text-xs font-bold text-[#142D4E]">Secure Patient Records</p>
          <p className="text-[10px] text-[#64748B]">Consent-gated access</p>
        </div>
      </GlassCard>

      {/* 6 · AI Assistant notification — top left (hidden on small screens) */}
      <GlassCard className="-left-1 top-0 hidden w-48 lg:block" float={{ dy: 9, dur: 6.4, delay: 1.9 }}>
        <CardTitle icon={Bell} label="AI Assistant" tone="text-[#16B8A6]" />
        <p className="mt-1 text-xs font-semibold text-[#142D4E]">Your summary is ready for review</p>
        <p className="text-[10px] text-[#64748B]">A doctor will approve it next</p>
      </GlassCard>
    </>
  );
}
