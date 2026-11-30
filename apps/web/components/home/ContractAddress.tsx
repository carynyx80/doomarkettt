"use client";

import { Check, Copy, ExternalLink } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { explorerAddr } from "@/lib/chain";
import { cn } from "@/lib/cn";
import { DOOM_CA, DOOM_TICKER } from "@/lib/token";

const SHORT_CA = `${DOOM_CA.slice(0, 8)}…${DOOM_CA.slice(-6)}`;

/** $DOOM contract address pill: full CA (middle-truncated on phones), copy button and explorer link. */
export function ContractAddress({ variant = "light", className }: { variant?: "light" | "dark"; className?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dark = variant === "dark";

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(DOOM_CA);
    } catch {
      return;
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-full border p-1 pl-3 sm:gap-2 sm:pl-4",
        dark
          ? "border-white/15 bg-white/[0.06] text-white"
          : "border-black/10 bg-white/80 text-ink shadow-[0_6px_24px_rgba(10,10,11,0.06)] backdrop-blur-md",
        className,
      )}
    >
      <span className={cn("shrink-0 text-[11px] font-bold uppercase tracking-widest", dark ? "text-purple-light" : "text-purple")}>
        {DOOM_TICKER} CA
      </span>
      <span className="min-w-0 truncate px-1 font-mono text-xs sm:text-sm" title={DOOM_CA}>
        <span className="sm:hidden" aria-hidden="true">
          {SHORT_CA}
        </span>
        <span className="sr-only sm:not-sr-only">{DOOM_CA}</span>
      </span>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Contract address copied" : `Copy ${DOOM_TICKER} contract address`}
        className={cn(
          "inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors sm:text-sm",
          dark ? "bg-white/10 hover:bg-purple/40" : "bg-ink text-white hover:bg-purple",
        )}
      >
        {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
        <span className="hidden sm:inline">{copied ? "Copied" : "Copy"}</span>
      </button>
      <a
        href={explorerAddr(DOOM_CA)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`View ${DOOM_TICKER} contract on the Elysium explorer (opens in a new tab)`}
        className={cn(
          "inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-full px-2 text-xs font-semibold transition-colors sm:px-3",
          dark ? "text-white/60 hover:text-purple-light" : "text-black/55 hover:text-purple",
        )}
      >
        <span className="hidden sm:inline">Explorer</span>
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied" : ""}
      </span>
    </div>
  );
}
