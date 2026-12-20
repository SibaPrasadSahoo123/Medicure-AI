import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { HeartPulse } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Hero artwork — photorealistic physician.
 *
 * The hero displays a REAL human doctor photograph (never a cartoon/vector):
 *   1. `public/doctor-photo.jpg`       — primary licensed photograph (Unsplash License)
 *   2. remote CDN copy of the same photo (offline-build fallback)
 *   3. `public/doctor-photo-alt.jpg`    — alternate licensed physician photograph
 *   4. branded gradient panel (last resort so the hero never renders empty)
 *
 * ASSET SWAP: to change the physician, replace `public/doctor-photo.jpg`.
 * Attribution and license notes live in `public/IMAGE-CREDITS.md`.
 *
 * Realism contract: the photograph itself is never filtered, warped or
 * facially animated — only the whole composition floats and parallaxes.
 * All motion stops under prefers-reduced-motion.
 */

const SOURCES = [
  "/doctor-photo.jpg",
  "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?q=80&w=1100&auto=format&fit=max",
  "/doctor-photo-alt.jpg",
  "https://images.unsplash.com/photo-1622253692010-333f2da6031d?q=80&w=1100&auto=format&fit=max",
];

export function HeroDoctor({ className }: { className?: string }) {
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0); // which source to try
  const failed = step >= SOURCES.length;

  // Subtle pointer parallax — the photo gently leans toward the cursor.
  const wrapRef = useRef<HTMLDivElement>(null);
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 120, damping: 18 });
  const sy = useSpring(py, { stiffness: 120, damping: 18 });

  useEffect(() => {
    if (reduced) return;
    const el = wrapRef.current;
    if (!el) return;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / r.width - 0.5) * 2;   // -1..1
      const ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
      px.set(nx * 7);
      py.set(ny * 5);
    };
    const onLeave = () => { px.set(0); py.set(0); };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [reduced, px, py]);

  // ── Last-resort branded panel ────────────────────────────────────────
  if (failed) {
    return (
      <div
        className={cn(
          "flex aspect-[4/5] w-full items-center justify-center rounded-t-[2.5rem] rounded-b-3xl bg-gradient-to-br from-[#1769AA] via-[#102A43] to-[#16B8A6]/70 shadow-card-hover",
          className
        )}
        aria-label="Medicure AI clinical assistant"
      >
        <div className="rounded-2xl bg-white/15 p-6 backdrop-blur">
          <HeartPulse className="h-10 w-10 text-white" />
          <p className="mt-3 max-w-[12rem] text-center text-sm font-semibold text-white">
            Medicure AI clinical assistant
          </p>
        </div>
      </div>
    );
  }

  const src = SOURCES[step];

  const photo = (
    <img
      key={src}
      src={src}
      alt="Professional physician in a white coat with a stethoscope — Medicure AI healthcare team"
      loading="eager"
      decoding="async"
      draggable={false}
      onError={() => setStep(s => s + 1)}
      className="h-full w-full select-none object-contain object-center"
    />
  );

  if (reduced) {
    return (
      <div ref={wrapRef} className={cn("relative", className)}>
        <PortraitFrame>{photo}</PortraitFrame>
      </div>
    );
  }

  return (
    <motion.div
      ref={wrapRef}
      className={cn("relative", className)}
      initial={{ opacity: 0, x: 56 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.75, ease: "easeOut" }}
      style={{ x: sx, y: sy }}
    >
      {/* soft brand glow behind the physician */}
      <motion.div
        aria-hidden
        className="absolute left-1/2 top-1/2 -z-10 h-[80%] w-[86%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(22,184,166,0.22),rgba(23,105,170,0.12)_55%,transparent_72%)]"
        animate={{ scale: [1, 1.05, 1], opacity: [0.85, 1, 0.85] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        animate={{ y: [0, -10, 0] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
      >
        <PortraitFrame>{photo}</PortraitFrame>
      </motion.div>
    </motion.div>
  );
}

/**
 * Portrait treatment that lets a rectangular photograph sit naturally in the
 * airy hero: a soft light-blue gradient backing panel plus a bottom fade mask
 * so the photo dissolves into the page instead of ending in a hard edge.
 * object-contain guarantees undistorted proportions with the face visible.
 */
function PortraitFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative mx-auto aspect-[4/5] w-full max-w-[30rem]">
      <div className="absolute inset-x-4 bottom-2 top-6 rounded-t-[2.5rem] rounded-b-3xl bg-gradient-to-b from-white/0 via-[#EAF3FA]/70 to-[#F5F9FC] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_30px_60px_-30px_rgba(16,42,67,0.35)]" />
      <div className="relative h-full w-full overflow-hidden rounded-t-[2.5rem] rounded-b-3xl">
        <div
          className="h-full w-full"
          style={{
            maskImage:
              "linear-gradient(to bottom, black 0%, black 74%, rgba(0,0,0,0.55) 88%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, black 0%, black 74%, rgba(0,0,0,0.55) 88%, transparent 100%)",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
