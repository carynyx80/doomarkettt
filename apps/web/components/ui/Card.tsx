import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  glow?: boolean;
}

export function Card({ className, glow, ...props }: CardProps) {
  return (
    <div
      className={cn("rounded-2xl border border-white/[0.06] bg-ink-800 p-5", glow && "shadow-glow ring-1 ring-purple/40", className)}
      {...props}
    />
  );
}
