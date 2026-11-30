"use client";

import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/cn";

/** Bonding-curve progress, 0..10000 bps. */
export function ProgressBar({ bps, className, showLabel = false }: { bps: number; className?: string; showLabel?: boolean }) {
  const reduce = useReducedMotion();
  const pct = Math.max(0, Math.min(100, (Number.isFinite(bps) ? bps : 0) / 100));
  return (
    <div className={cn("w-full", className)}>
      <div
        className="relative h-2 w-full overflow-hidden rounded-full bg-white/[0.06]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
      >
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-purple to-purple-light shadow-[0_0_12px_rgba(124,58,237,0.7)]"
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 20 }}
        />
      </div>
      {showLabel && <div className="mt-1 text-right font-mono text-[11px] tabular text-white/50">{pct.toFixed(1)}%</div>}
    </div>
  );
}
