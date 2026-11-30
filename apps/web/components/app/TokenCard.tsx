"use client";

import Link from "next/link";
import { memo, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Users } from "lucide-react";
import type { PublicToken } from "@doomarket/shared";
import { ProgressBar, TokenAvatar } from "@/components/ui";
import { fmtHype, fmtPrice, fmtUsd, timeAgo } from "@/lib/format";
import { Change, Skeleton } from "./bits";
import { StatusChip } from "./StatusChip";
import { cn } from "./util";

/** mcap in USD (1e18 scaled) from the live HYPE mcap and the HYPE/USD price; falls back to API value. */
export function mcapUsdOf(t: Pick<PublicToken, "mcapHype" | "mcapUsd">, hypeUsd: string | null | undefined): string | null {
  if (hypeUsd) {
    try {
      return ((BigInt(t.mcapHype) * BigInt(hypeUsd)) / 10n ** 18n).toString();
    } catch {
      /* fall through */
    }
  }
  return t.mcapUsd;
}

export function fmtMcap(t: Pick<PublicToken, "mcapHype" | "mcapUsd">, hypeUsd?: string | null): string {
  const usd = mcapUsdOf(t, hypeUsd);
  return usd ? fmtUsd(usd) : `${fmtHype(t.mcapHype, 2)} HYPE`;
}

/** Flash purple briefly when `value` changes (live tick). */
export function useFlash(value: unknown) {
  const [flash, setFlash] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setFlash(true);
    const id = setTimeout(() => setFlash(false), 700);
    return () => clearTimeout(id);
  }, [value]);
  return flash;
}

export const TokenCard = memo(function TokenCard({ t, hypeUsd, index = 0 }: { t: PublicToken; hypeUsd?: string | null; index?: number }) {
  const flash = useFlash(t.priceHype);
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 12) * 0.03, type: "spring", stiffness: 300, damping: 30 }}
      className="h-full"
    >
      <Link
        href={`/token/${t.id}`}
        className={cn(
          "group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.06] bg-ink-800 p-4 transition duration-300 active:scale-[0.99]",
          "hover:-translate-y-0.5 hover:border-purple/40 hover:shadow-[0_10px_40px_-10px_rgba(124,58,237,0.45)]",
          flash && "border-purple/50",
        )}
      >
        <div className="pointer-events-none absolute -right-16 -top-16 h-32 w-32 rounded-full bg-purple/0 blur-3xl transition duration-500 group-hover:bg-purple/25" />
        <div className="flex items-start gap-3">
          <TokenAvatar src={t.imageUrl} ticker={t.ticker} size={48} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              <p className="min-w-0 truncate font-semibold text-white">{t.name}</p>
              {t.status !== "LIVE" && <StatusChip status={t.status} />}
            </div>
            <p className="mt-0.5 truncate text-xs text-white/45">
              <span className="font-mono text-purple-light">${t.ticker}</span> · {t.creator} · {timeAgo(t.liveAt)}
            </p>
          </div>
          <Change bps={t.change24hBps} className="shrink-0 rounded-md bg-white/[0.03] px-1.5 py-0.5 text-xs" />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2.5">
          <Stat label="Price" value={<span className={cn("transition-colors", flash && "text-purple-light")}>{fmtPrice(t.priceHype)}</span>} />
          <Stat label="Mcap" value={fmtMcap(t, hypeUsd)} />
          <Stat label="24h vol" value={`${fmtHype(t.volume24hHype, 2)} HYPE`} />
          <Stat
            label="Holders"
            value={
              <span className="inline-flex items-center gap-1">
                <Users className="h-3 w-3 text-white/35" />
                {t.holderCount.toLocaleString()}
              </span>
            }
          />
        </div>

        <div className="mt-auto pt-4">
          <div className="mb-1.5 flex justify-between text-[11px] text-white/40">
            <span>{t.status === "GRADUATED" ? "Graduated" : t.status === "GRADUATING" ? "Graduating…" : "Bonding curve"}</span>
            <span className="font-mono tabular-nums">{(t.progressBps / 100).toFixed(1)}%</span>
          </div>
          <ProgressBar bps={t.progressBps} />
        </div>
      </Link>
    </motion.div>
  );
});

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-[0.16em] text-white/35">{label}</p>
      <p className="truncate font-mono text-sm tabular-nums text-white">{value}</p>
    </div>
  );
}

export function TokenCardSkeleton() {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-white/[0.06] bg-ink-800 p-4" aria-hidden="true">
      <div className="flex items-center gap-3">
        <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-2.5 w-10" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
      <Skeleton className="mt-4 h-2 w-full rounded-full" />
    </div>
  );
}
