"use client";

import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";

export function ContractCard({ address, explorerHref }: { address: string; explorerHref: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
    } catch {
      /* clipboard unavailable; address remains selectable */
    }
  }

  return (
    <div className="relative mb-8 overflow-hidden rounded-3xl border border-purple/30 bg-ink-800 p-5 sm:mb-10 sm:p-8">
      <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-purple/40 blur-[90px]" />
      <div className="relative text-xs font-bold uppercase tracking-[0.2em] text-purple-light">Contract address</div>
      <p className="relative mt-3 select-all break-all font-mono text-sm leading-relaxed text-white sm:text-base">{address}</p>
      <div className="relative mt-5 flex flex-col gap-3 min-[380px]:flex-row">
        <button
          type="button"
          onClick={copy}
          aria-live="polite"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-purple px-5 text-sm font-semibold text-white transition hover:bg-purple-light"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied" : "Copy"}
        </button>
        <a
          href={explorerHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/10 px-5 text-sm font-semibold text-white/80 transition hover:border-white/25 hover:text-white"
        >
          Explorer <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    </div>
  );
}
