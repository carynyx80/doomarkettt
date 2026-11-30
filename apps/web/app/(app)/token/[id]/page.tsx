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
  const lg = useIsLg();

  const t = tq.data;
  if (tq.isLoading) return <TokenSkeleton />;
  if (!t)
    return (
      <div className="mx-auto max-w-lg py-16">
        <Empty
          title={tq.error instanceof ApiError && tq.error.status === 404 ? "Token not found" : "Couldn't load token"}
          body={tq.error instanceof ApiError && tq.error.status === 404 ? "It may still be in stealth, or it was removed." : "Check your connection and try again."}
        >
          <Link href="/app" className="text-sm text-purple-light hover:underline">
            Back to Explore
          </Link>
        </Empty>
      </div>
    );

  return (
    <div className="mx-auto w-full max-w-7xl">
      <Link href="/app" className="mb-4 inline-flex items-center gap-1.5 text-sm text-white/45 hover:text-white">
        <ArrowLeft className="h-4 w-4" /> Explore
      </Link>

      <Header t={t} hypeUsd={stats.data?.hypeUsd ?? null} />

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-4">
          <Panel>
            <PriceChart tokenId={t.id} livePrice={t.priceHype} />
          </Panel>
          {/* mobile: trade panel right under the chart */}
          {!lg && <TradePanel token={t} toast={toast} />}
          <div className="grid gap-4 md:grid-cols-2">
            <CurveCard t={t} />
            <MyPosition tokenId={t.id} ticker={t.ticker} livePrice={t.priceHype} />
          </div>
          <TradeFeed tokenId={t.id} />
        </div>
        <aside className="hidden lg:block">
          <div className="sticky top-4 space-y-4">{lg && <TradePanel token={t} toast={toast} />}</div>
        </aside>
      </div>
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
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="flex min-w-0 items-start gap-4">
        <TokenAvatar src={t.imageUrl} ticker={t.ticker} size={64} className="shrink-0 shadow-glow" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">{t.name}</h1>
            <span className="font-mono text-sm text-purple-light">${t.ticker}</span>
            <StatusChip status={t.status} />
          </div>
          <p className="mt-1 text-sm text-white/45">
            by <span className={cn(t.creator.startsWith("@") ? "text-white/80" : "font-mono text-white/60")}>{t.creator}</span> · live {timeAgo(t.liveAt)}
          </p>
          {t.description && <p className="mt-2 line-clamp-3 max-w-2xl text-sm text-white/60">{t.description}</p>}
          {socials.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-2.5 py-1 text-xs text-white/60 transition hover:border-purple/50 hover:text-white"
                >
                  <s.icon className="h-3.5 w-3.5" /> {s.label}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 md:shrink-0">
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
    <div>
      <p className="text-[10px] uppercase tracking-[0.16em] text-white/35">{label}</p>
      <p className="font-mono text-lg tabular-nums text-white">{value}</p>
      {sub && <p className="font-mono text-[11px] text-white/35">{sub}</p>}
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
      <div className="flex items-center gap-4">
        <Skeleton className="h-16 w-16 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Skeleton className="h-[420px] rounded-2xl" />
        <Skeleton className="h-[460px] rounded-2xl" />
      </div>
    </div>
  );
}

/** One TradePanel instance only: placed under the chart on mobile, sticky sidebar on lg. */
function useIsLg() {
  const [lg, setLg] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1024px)");
    const on = () => setLg(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return lg;
}
