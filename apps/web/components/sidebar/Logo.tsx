"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";

export function LogoMark({ className }: { className?: string }) {
  const gid = `dbg-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 32 32" className={cn("h-8 w-8", className)} aria-hidden="true">
      <defs>
        <radialGradient id={gid} cx="35%" cy="35%" r="75%">
          <stop offset="0%" stopColor="#A78BFA" />
          <stop offset="60%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#3B0F8C" />
        </radialGradient>
      </defs>
      <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" fill="#0A0A0B" stroke="rgba(167,139,250,0.35)" />
      <circle cx="16" cy="16" r="9" fill={`url(#${gid})`} />
      <rect x="7" y="14.5" width="18" height="3" rx="1.5" fill="#0A0A0B" />
    </svg>
  );
}

export function Logo({ collapsed, className }: { collapsed?: boolean; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark className="shrink-0" />
      {!collapsed && <span className="font-display text-[17px] font-extrabold tracking-tight">DOOMARKET</span>}
    </span>
  );
}
