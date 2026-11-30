"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, ExternalLink, Globe, GraduationCap, Loader2, Send, Twitter, Users, Wallet } from "lucide-react";
import { ApiError } from "@/lib/api";
import { useStats, useToken } from "@/lib/hooks";
import { explorerAddr } from "@/lib/chain";
import { fmtHype, fmtPrice, shortAddr, timeAgo } from "@/lib/format";
import { ProgressBar, TokenAvatar } from "@/components/ui";
import { Change, Empty, Panel, Skeleton } from "@/components/app/bits";
import { PriceChart } from "@/components/app/PriceChart";
import { TradePanel } from "@/components/app/TradePanel";
import { TradeFeed } from "@/components/app/TradeFeed";
import { BottomSheet } from "@/components/app/BottomSheet";
import { MyPosition } from "@/components/app/MyPosition";
import { StatusChip } from "@/components/app/StatusChip";
import { fmtMcap, useFlash } from "@/components/app/TokenCard";
import { useToasts } from "@/components/app/Toast";
import { cn } from "@/components/app/util";
import type { PublicToken } from "@doomarket/shared";

export default function TokenPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const tq = useToken(id);
  const stats = useStats();
  const { toast, toasts } = useToasts();
  const bp = useBreakpoint();
  const [sheet, setSheet] = useState<null | "buy" | "sell">(null);
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [busy, setBusy] = useState(false);

  // leaving mobile layout: close the sheet
  useEffect(() => {
    if (bp !== "sm") setSheet(null);
  }, [bp]);

  const t = tq.data;
  if (tq.isLoading) return <TokenSkeleton />;
  if (!t)
    return (
      <div className="mx-auto max-w-lg py-10 sm:py-16">
        <Empty
          title={tq.error instanceof ApiError && tq.error.status === 404 ? "Token not found" : "Couldn't load token"}
          body={tq.error instanceof ApiError && tq.error.status === 404 ? "It may still be in stealth, or it was removed." : "Check your connection and try again."}
        >
          <div className="flex flex-wrap items-center justify-center gap-2">
            {!(tq.error instanceof ApiError && tq.error.status === 404) && (
              <button onClick={() => void tq.refetch()} className="min-h-[44px] rounded-xl border border-white/10 px-4 text-sm text-white/80 hover:text-white">
                Retry
              </button>
            )}
            <Link href="/app" className="inline-flex min-h-[44px] items-center px-3 text-sm text-purple-light hover:underline">
              Back to Explore
            </Link>
          </div>
        </Empty>
      </div>
    );

  const panel = (
    <TradePanel
      token={t}
      toast={toast}
      side={side}
      onSideChange={setSide}
      onBusyChange={setBusy}
      onFilled={() => setSheet(null)}
      variant={bp === "sm" ? "sheet" : "card"}
    />
  );
  const chart = (
    <section className="rounded-2xl border border-white/[0.06] bg-ink-800 p-3 sm:p-5">
      <PriceChart tokenId={t.id} livePrice={t.priceHype} />
    </section>
  );
  const position = <MyPosition tokenId={t.id} ticker={t.ticker} livePrice={t.priceHype} />;
  const closed = t.status !== "LIVE";

  return (
    <div className="mx-auto w-full max-w-7xl">
      <Link href="/app" className="-ml-1 mb-3 inline-flex min-h-[44px] items-center gap-1.5 px-1 text-sm text-white/45 hover:text-white sm:mb-4 sm:min-h-0">
        <ArrowLeft className="h-4 w-4" /> Explore
      </Link>

      <Header t={t} hypeUsd={stats.data?.hypeUsd ?? null} />

      {bp === "xl" ? (
        <div className="mt-6 grid grid-cols-[minmax(0,1fr)_380px] gap-5">
          <div className="min-w-0 space-y-5">
            {chart}
            {position}
            <TradeFeed tokenId={t.id} />
          </div>
          <aside className="min-w-0">
            <div className="sticky top-4 space-y-5">
              {panel}
              <CurveCard t={t} />
            </div>
          </aside>
        </div>
      ) : bp === "lg" ? (
        <div className="mt-6 space-y-5">
          {chart}
          <div className="grid grid-cols-2 items-start gap-5">
            <div className="sticky top-4">{panel}</div>
            <div className="min-w-0 space-y-5">
              <CurveCard t={t} />
              {position}
            </div>
          </div>
          <TradeFeed tokenId={t.id} />
        </div>
      ) : (
        <>
          <div className="mt-4 space-y-4">
            {chart}
            <div className="grid gap-4 md:grid-cols-2">
              <CurveCard t={t} />
              {position}
            </div>
            <TradeFeed tokenId={t.id} />
          </div>

          {/* sticky action bar, above the shell's mobile tab bar (--app-bottomnav-h is 0 at md+) */}
          <div className="sticky bottom-[var(--app-bottomnav-h,calc(64px+env(safe-area-inset-bottom)))] z-30 -mx-[var(--app-gutter,16px)] -mb-8 mt-4 border-t border-white/[0.06] bg-ink-900/90 px-[var(--app-gutter,16px)] py-2.5 backdrop-blur-xl md:-mb-16 md:pb-[calc(env(safe-area-inset-bottom)+10px)]">
            <div className="mx-auto flex max-w-3xl items-center gap-3">
              <div className="min-w-0 shrink-0">
                <p className="text-[10px] uppercase tracking-[0.16em] text-white/35">${t.ticker}</p>
                <p className="font-mono text-sm tabular-nums text-white">{fmtPrice(t.priceHype)}</p>
              </div>
              {closed ? (
                <p className="flex min-h-[48px] flex-1 items-center justify-end text-right text-xs text-white/50">
                  {t.status === "GRADUATED" ? "Graduated: trading moved to the DEX" : "Graduating: trading paused"}
                </p>
              ) : (
                <div className="grid flex-1 grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      setSide("buy");
                      setSheet("buy");
                    }}
                    className="h-12 rounded-xl bg-purple text-sm font-semibold text-white shadow-glow transition active:scale-[0.98]"
                  >
                    Buy
                  </button>
                  <button
                    onClick={() => {
                      setSide("sell");
                      setSheet("sell");
                    }}
                    className="h-12 rounded-xl border border-white/15 bg-white/[0.04] text-sm font-semibold text-white transition active:scale-[0.98]"
                  >
                    Sell
                  </button>
                </div>
              )}
            </div>
          </div>

          <BottomSheet
            open={sheet !== null}
            onClose={() => setSheet(null)}
            locked={busy}
            title={
              <span className="flex items-center gap-2">
                <TokenAvatar src={t.imageUrl} ticker={t.ticker} size={24} className="shrink-0" />
                <span className="truncate">Trade ${t.ticker}</span>
                <span className="font-mono text-xs font-normal tabular-nums text-white/45">{fmtPrice(t.priceHype)}</span>
              </span>
            }
          >
            {panel}
          </BottomSheet>
        </>
      )}
      {toasts}
    </div>
  );
}

function Header({ t, hypeUsd }: { t: PublicToken; hypeUsd: string | null }) {
  const flash = useFlash(t.priceHype);
  const socials = [
    t.socials.x && { href: t.socials.x.startsWith("http") ? t.socials.x : `https://x.com/${t.socials.x.replace(/^@/, "")}`, icon: Twitter, label: "X" },
    t.socials.telegram && { href: t.socials.telegram.startsWith("http") ? t.socials.telegram : `https://t.me/${t.socials.telegram.replace(/^@/, "")}`, icon: Send, label: "Telegram" },
    t.socials.website && { href: t.socials.website, icon: Globe, label: "Website" },
  ].filter(Boolean) as { href: string; icon: typeof Globe; label: string }[];

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between xl:gap-8">
      <div className="flex min-w-0 items-start gap-3 sm:gap-4">
        <TokenAvatar src={t.imageUrl} ticker={t.ticker} size={56} className="shrink-0 shadow-glow" />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <h1 className="min-w-0 max-w-full truncate font-display text-xl font-semibold tracking-tight text-white sm:text-3xl">{t.name}</h1>
            <span className="font-mono text-sm text-purple-light">${t.ticker}</span>
            <StatusChip status={t.status} />
          </div>
          <p className="mt-1 truncate text-xs text-white/45 sm:text-sm">
            by <span className={cn(t.creator.startsWith("@") ? "text-white/80" : "font-mono text-white/60")}>{t.creator}</span> · live {timeAgo(t.liveAt)}
          </p>
          {t.description && <p className="mt-2 line-clamp-2 max-w-2xl break-words text-sm text-white/60 sm:line-clamp-3">{t.description}</p>}
          {socials.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 text-xs text-white/60 transition hover:border-purple/50 hover:text-white sm:h-8 sm:px-2.5"
                >
                  <s.icon className="h-3.5 w-3.5" /> {s.label}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.06] sm:grid-cols-4 xl:shrink-0">
        <Metric label="Price" value={<span className={cn("transition-colors", flash && "text-purple-light")}>{fmtPrice(t.priceHype)}</span>} sub="HYPE" />
        <Metric label="Mcap" value={fmtMcap(t, hypeUsd)} />
        <Metric label="24h" value={<Change bps={t.change24hBps} />} sub={`${fmtHype(t.volume24hHype, 2)} vol`} />
        <Metric
          label="Holders"
          value={
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5 text-white/35" />
              {t.holderCount.toLocaleString()}
            </span>
          }
        />
      </div>
    </motion.div>
  );
}

function Metric({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="min-w-0 bg-ink-800 px-3 py-2.5 xl:min-w-[120px] xl:px-4">
      <p className="text-[10px] uppercase tracking-[0.16em] text-white/35">{label}</p>
      <p className="truncate font-mono text-base tabular-nums text-white sm:text-lg">{value}</p>
      <p className="truncate font-mono text-[11px] tabular-nums text-white/35">{sub ?? "\u00a0"}</p>
    </div>
  );
}

function CurveCard({ t }: { t: PublicToken }) {
  return (
    <Panel title="Bonding curve">
      <div className="mb-2 flex items-baseline justify-between">
        <span className="font-mono text-3xl tabular-nums text-white">{(t.progressBps / 100).toFixed(1)}%</span>
        <span className="text-xs text-white/40">to graduation</span>
      </div>
      <ProgressBar bps={t.progressBps} />
      <p className="mt-2 text-xs text-white/40">Total volume {fmtHype(t.volumeHype, 2)} HYPE</p>

      {t.status === "GRADUATING" && (
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-400/20 bg-amber-400/5 p-3">
          <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-amber-300" />
          <div className="text-xs">
            <p className="font-medium text-amber-200">Graduating</p>
            <p className="mt-0.5 text-white/50">Deploying the ERC-20 and seeding DEX liquidity on Elysium. The curve is closed while this runs.</p>
          </div>
        </div>
      )}

      {t.status === "GRADUATED" && (
        <div className="mt-4 rounded-xl border border-purple/30 bg-purple/10 p-3 text-xs">
          <p className="flex items-center gap-1.5 font-medium text-white">
            <GraduationCap className="h-4 w-4 text-purple-light" /> Graduated to the DEX
          </p>
          <div className="mt-2 space-y-1">
            {t.contractAddress && (
              <a href={explorerAddr(t.contractAddress)} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-2 text-white/60 hover:text-purple-light">
                <span>Token contract</span>
                <span className="inline-flex items-center gap-1 font-mono">
                  {shortAddr(t.contractAddress)} <ExternalLink className="h-3 w-3" />
                </span>
              </a>
            )}
            {t.poolAddress && (
              <a href={explorerAddr(t.poolAddress)} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-2 text-white/60 hover:text-purple-light">
                <span>Liquidity pool</span>
                <span className="inline-flex items-center gap-1 font-mono">
                  {shortAddr(t.poolAddress)} <ExternalLink className="h-3 w-3" />
                </span>
              </a>
            )}
          </div>
          <Link href="/wallet" className="mt-3 inline-flex items-center gap-1.5 text-purple-light hover:underline">
            <Wallet className="h-3.5 w-3.5" /> Holders can withdraw real tokens from Wallet
          </Link>
        </div>
      )}
    </Panel>
  );
}

function TokenSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl">
      <Skeleton className="mb-4 h-5 w-20" />
      <div className="flex items-center gap-4">
        <Skeleton className="h-14 w-14 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-7 w-48 max-w-full" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl sm:grid-cols-4 xl:hidden">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[68px] rounded-none" />
        ))}
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Skeleton className="h-[340px] rounded-2xl sm:h-[440px]" />
        <Skeleton className="hidden h-[460px] rounded-2xl xl:block" />
      </div>
    </div>
  );
}

type Bp = "sm" | "lg" | "xl";
const bpNow = (): Bp => (window.matchMedia("(min-width: 1280px)").matches ? "xl" : window.matchMedia("(min-width: 1024px)").matches ? "lg" : "sm");

/**
 * One TradePanel instance only, placed per breakpoint:
 * sm/md: bottom sheet behind a sticky Buy/Sell bar · lg: beside the curve under the chart · xl: sticky sidebar.
 */
function useBreakpoint(): Bp {
  const [bp, setBp] = useState<Bp>(() => (typeof window === "undefined" ? "xl" : bpNow()));
  useEffect(() => {
    const ms = [window.matchMedia("(min-width: 1024px)"), window.matchMedia("(min-width: 1280px)")];
    const on = () => setBp(bpNow());
    on();
    ms.forEach((m) => m.addEventListener("change", on));
    return () => ms.forEach((m) => m.removeEventListener("change", on));
  }, []);
  return bp;
}
