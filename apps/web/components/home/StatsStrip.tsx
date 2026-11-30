"use client";

import { WAD } from "@doomarket/shared";
import { useStats } from "@/lib/hooks";
import { CountUp } from "./CountUp";

const compact = (n: number) => {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e4) return `${(n / 1e3).toFixed(1)}K`;
  return Math.round(n).toLocaleString("en-US");
};

/** Whole units from a 1e18-scaled string, as a JS number for display only. */
const wholeUnits = (s?: string | null): number => {
  if (!s) return 0;
  try {
    const v = BigInt(s);
    return Number(v / WAD) + Number(v % WAD) / 1e18;
  } catch {
    return 0;
  }
};

export function StatsStrip() {
  const { data } = useStats();
  const launched = data?.tokensLaunched ?? 0;
  const graduated = data?.graduated ?? 0;
  const volHype = wholeUnits(data?.volume24hHype);
  const hypeUsd = wholeUnits(data?.hypeUsd);
  const volUsd = hypeUsd > 0 ? volHype * hypeUsd : 0;

  const items = [
    { label: "Tokens launched", node: <CountUp to={launched} /> },
    {
      label: "24h volume",
      node: (
        <>
          <CountUp to={volHype} format={compact} />
          <span className="ml-1 text-[0.45em] font-bold text-black/40 sm:ml-2">HYPE</span>
        </>
      ),
      sub: volUsd > 0 ? `≈ $${compact(volUsd)}` : undefined,
    },
    { label: "Graduated to DEX", node: <CountUp to={graduated} /> },
  ];

  return (
    <section aria-label="Live platform stats" className="relative z-10 border-y border-black/[0.06] bg-paper-off">
      <div className="mx-auto grid max-w-6xl grid-cols-3 divide-x divide-black/[0.06] sm:px-6">
        {items.map((it) => (
          <div key={it.label} className="flex min-w-0 flex-col items-center justify-start px-2 py-6 text-center sm:px-6 sm:py-10">
            <div className="whitespace-nowrap font-display text-[1.6rem] font-black leading-none tabular tracking-tight text-ink sm:text-4xl lg:text-5xl">{it.node}</div>
            <div className="mt-2.5 flex items-start justify-center gap-1.5 text-[10px] font-bold uppercase leading-tight tracking-[0.12em] text-black/45 sm:mt-3 sm:items-center sm:gap-2 sm:text-xs sm:tracking-[0.18em]">
              <span className="relative mt-[3px] hidden h-1.5 w-1.5 shrink-0 sm:mt-0 sm:flex">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-purple opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-purple" />
              </span>
              {it.label}
            </div>
            {it.sub && <div className="mt-1 font-mono text-[11px] text-black/40 sm:text-xs">{it.sub}</div>}
          </div>
        ))}
      </div>
    </section>
  );
}
