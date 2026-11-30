"use client";

import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import type { PublicToken } from "@doomarket/shared";
import { TokenAvatar } from "@/components/ui/TokenAvatar";
import { cn } from "@/lib/cn";
import { fmtHype, fmtPct, fmtPrice, fmtUsd } from "@/lib/format";
import { useLivePrices, useTokens } from "@/lib/hooks";

function RailCard({ t }: { t: PublicToken }) {
  const up = t.change24hBps >= 0;
  return (
    <Link
      href={`/token/${t.id}`}
      className="group/card flex w-[260px] shrink-0 flex-col gap-4 rounded-3xl border border-black/[0.07] bg-white p-5 shadow-[0_8px_30px_rgba(10,10,11,0.05)] transition-all hover:-translate-y-1 hover:border-purple/40 hover:shadow-[0_16px_40px_rgba(124,58,237,0.18)]"
    >
      <div className="flex items-center gap-3">
        <TokenAvatar src={t.imageUrl} ticker={t.ticker} size={44} />
        <div className="min-w-0">
          <div className="truncate font-bold text-ink">{t.name}</div>
          <div className="font-mono text-xs text-black/45">${t.ticker}</div>
        </div>
      </div>
      <div className="flex items-end justify-between">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-black/40">Price</div>
          <div className="font-mono text-sm font-semibold tabular text-ink">{fmtPrice(t.priceHype)} HYPE</div>
        </div>
        <div className={cn("font-mono text-sm font-bold tabular", up ? "text-up" : "text-down")}>{fmtPct(t.change24hBps)}</div>
      </div>
      <div className="flex items-center justify-between text-xs text-black/50">
        <span>MC {t.mcapUsd ? fmtUsd(t.mcapUsd) : `${fmtHype(t.mcapHype, 1)} HYPE`}</span>
        <span>{t.holderCount} holders</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06]">
        <div className="h-full rounded-full bg-gradient-to-r from-purple to-purple-light" style={{ width: `${Math.min(100, t.progressBps / 100)}%` }} />
      </div>
    </Link>
  );
}

export function TrendingRail() {
  useLivePrices();
  const { data, isLoading, isError } = useTokens("trending");
  const reduce = useReducedMotion();
  const tokens = data?.tokens ?? [];

  return (
    <section className="relative z-10 overflow-hidden py-20 sm:py-28">
      <div className="mx-auto mb-10 flex max-w-6xl flex-wrap items-end justify-between gap-4 px-4 sm:px-6">
        <div>
          <div className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-purple">Live now</div>
          <h2 className="font-display text-3xl font-black tracking-tight sm:text-5xl">Trending in the dark</h2>
        </div>
        <Link href="/app" className="text-sm font-semibold text-black/60 underline-offset-4 hover:text-purple hover:underline">
          View all tokens →
        </Link>
      </div>

      {isLoading ? (
        <div className="flex gap-4 overflow-hidden px-4 sm:px-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-[210px] w-[260px] shrink-0 animate-pulse rounded-3xl bg-black/[0.04]" />
          ))}
        </div>
      ) : tokens.length === 0 ? (
        <div className="mx-4 rounded-3xl border border-dashed border-black/15 bg-paper-off px-6 py-14 text-center sm:mx-auto sm:max-w-6xl">
          <p className="font-display text-xl font-bold">{isError ? "The feed is resting." : "Nothing trending yet."}</p>
          <p className="mt-2 text-sm text-black/50">
            {isError ? "Live data is unavailable right now. Check back shortly." : "Be the first to launch in the dark."}
          </p>
          <Link href="/launch" className="mt-5 inline-block rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-purple">
            Launch a token
          </Link>
        </div>
      ) : reduce || tokens.length < 3 ? (
        <div className="no-scrollbar flex gap-4 overflow-x-auto px-4 pb-4 sm:px-6">
          {tokens.map((t) => (
            <RailCard key={t.id} t={t} />
          ))}
        </div>
      ) : (
        <div className="group relative [mask-image:linear-gradient(90deg,transparent,black_6%,black_94%,transparent)]">
          <div
            className="flex w-max animate-marquee gap-4 py-4 group-hover:[animation-play-state:paused]"
            style={{ animationDuration: `${Math.max(30, tokens.length * 6)}s` }}
          >
            {[...tokens, ...tokens].map((t, i) => (
              <div key={`${t.id}-${i}`} aria-hidden={i >= tokens.length ? true : undefined} inert={i >= tokens.length ? true : undefined}>
                <RailCard t={t} />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
