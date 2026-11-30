import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type PillTone = "default" | "purple" | "up" | "down" | "warn";

const tones: Record<PillTone, string> = {
  default: "bg-white/5 text-white/70 border-white/10",
  purple: "bg-purple/15 text-purple-light border-purple/30",
  up: "bg-up/10 text-up border-up/25",
  down: "bg-down/10 text-down border-down/25",
  warn: "bg-amber-400/10 text-amber-300 border-amber-400/30",
};

export function Pill({ tone = "default", className, ...rest }: HTMLAttributes<HTMLSpanElement> & { tone?: PillTone }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide", tones[tone], className)}
      {...rest}
    />
  );
}
