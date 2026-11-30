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
      className="group/card flex w-[248px] shrink-0 snap-start flex-col gap-4 rounded-3xl sm:w-[260px] border border-black/[0.07] bg-white p-5 shadow-[0_8px_30px_rgba(10,10,11,0.05)] transition-all hover:-translate-y-1 hover:border-purple/40 hover:shadow-[0_16px_40px_rgba(124,58,237,0.18)]"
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

const CARD_STRIDE = 276; // card width + gap at desktop sizes
/** Marquee needs each half of the track to be wider than the viewport, or a gap scrolls into view. */
const MIN_HALF_WIDTH = 2000;

export function TrendingRail() {
  useLivePrices();
  const { data, isLoading, isError } = useTokens("trending");
  const reduce = useReducedMotion();
  const tokens = data?.tokens ?? [];
  const copies = tokens.length ? Math.max(1, Math.ceil(MIN_HALF_WIDTH / (tokens.length * CARD_STRIDE))) : 1;
  const half = Array.from({ length: copies }, () => tokens).flat();

  const scroller = (
    <div className="no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-4 pt-1 sm:scroll-px-6 sm:px-6 lg:mx-auto lg:max-w-6xl">
      {tokens.map((t) => (
        <RailCard key={t.id} t={t} />
      ))}
    </div>
  );

  return (
    <section className="relative z-10 overflow-hidden pb-6 pt-16 sm:py-24 lg:py-28">
      <div className="mx-auto mb-8 flex max-w-6xl flex-wrap items-end justify-between gap-x-4 gap-y-2 px-4 sm:mb-10 sm:px-6">
        <div>
          <div className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-purple">Live now</div>
          <h2 className="font-display text-3xl font-black leading-[1.02] tracking-tight sm:text-5xl">Trending in the dark</h2>
        </div>
        <Link
          href="/app"
          className="-my-2 inline-flex min-h-[44px] items-center text-sm font-semibold text-black/60 underline-offset-4 hover:text-purple hover:underline"
        >
          View all tokens →
        </Link>
      </div>

      {isLoading ? (
        <div className="flex gap-4 overflow-hidden px-4 sm:px-6 lg:mx-auto lg:max-w-6xl">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-[210px] w-[248px] shrink-0 animate-pulse rounded-3xl bg-black/[0.04] sm:w-[260px]" />
          ))}
        </div>
      ) : tokens.length === 0 ? (
        <div className="px-4 sm:px-6">
          <div className="mx-auto max-w-6xl rounded-3xl border border-dashed border-black/15 bg-paper-off px-6 py-12 text-center sm:py-14">
            <p className="font-display text-xl font-bold">{isError ? "The feed is resting." : "Nothing trending yet."}</p>
            <p className="mt-2 text-sm text-black/50">
              {isError ? "Live data is unavailable right now. Check back shortly." : "Be the first to launch in the dark."}
            </p>
            <Link
              href="/launch"
              className="mt-5 inline-flex min-h-[44px] items-center rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-purple"
            >
              Launch a token
            </Link>
          </div>
        </div>
      ) : reduce || tokens.length < 3 ? (
        scroller
      ) : (
        <>
          {/* phones/tablets: swipeable, snap-scrolling row (no auto-moving marquee to fight with) */}
          <div className="md:hidden">{scroller}</div>
          {/* desktop: marquee, paused on hover */}
          <div className="group relative hidden [mask-image:linear-gradient(90deg,transparent,black_6%,black_94%,transparent)] md:block">
            <div
              className="flex w-max animate-marquee py-4 group-hover:[animation-play-state:paused]"
              style={{ animationDuration: `${Math.max(30, half.length * 6)}s` }}
            >
              {[...half, ...half].map((t, i) => (
                <div key={`${t.id}-${i}`} className="pr-4" aria-hidden={i >= tokens.length ? true : undefined} inert={i >= tokens.length ? true : undefined}>
                  <RailCard t={t} />
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
