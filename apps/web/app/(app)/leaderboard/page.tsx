"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Crown, EyeOff, Rocket, TrendingUp } from "lucide-react";
import { api } from "@/lib/api";
import { fmtHype } from "@/lib/format";
import { PageTitle, Panel, Skeleton, Empty } from "@/components/app/bits";
import type { Leaderboard } from "@/components/app/types";
import { cn } from "@/components/app/util";

export default function LeaderboardPage() {
  const q = useQuery({ queryKey: ["leaderboard"], queryFn: () => api<Leaderboard>("/leaderboard"), refetchInterval: 60_000 });

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageTitle
        title="Leaderboard"
        sub={
          <>
            Last 7 days. Opt-in only: wallets and positions are never shown. Join from{" "}
            <Link href="/portfolio" className="text-purple-light underline-offset-4 hover:underline">
              your portfolio
            </Link>
            .
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Board
          title="Top traders"
          icon={<TrendingUp className="h-4 w-4" />}
          loading={q.isLoading}
          error={q.isError}
          rows={(q.data?.traders ?? []).map((t) => ({ rank: t.rank, handle: t.handle, vol: t.volumeHype, n: t.trades, nLabel: "trades" }))}
        />
        <Board
          title="Top creators"
          icon={<Rocket className="h-4 w-4" />}
          loading={q.isLoading}
          error={q.isError}
          rows={(q.data?.creators ?? []).map((c) => ({ rank: c.rank, handle: c.handle, vol: c.volumeHype, n: c.launches, nLabel: "launches" }))}
        />
      </div>
    </div>
  );
}

type Row = { rank: number; handle: string; vol: string; n: number; nLabel: string };

function Board({ title, icon, rows, loading, error }: { title: string; icon: React.ReactNode; rows: Row[]; loading: boolean; error: boolean }) {
  return (
    <Panel title={<span className="flex items-center gap-2">{icon}{title}</span>}>
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : error ? (
        <Empty title="Couldn't load the leaderboard" body="Try again in a moment." />
      ) : rows.length === 0 ? (
        <Empty icon={<EyeOff className="h-6 w-6" />} title="Nobody has stepped out of the dark yet" body="Opt in from your portfolio to appear here under your anonymous handle." />
      ) : (
        <ol className="divide-y divide-white/[0.04]">
          {rows.map((r, i) => (
            <motion.li
              key={`${r.rank}-${r.handle}`}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.025 }}
              className="flex min-h-[56px] items-center gap-3 py-2.5"
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs tabular-nums",
                  r.rank === 1 ? "bg-purple text-white shadow-glow" : r.rank <= 3 ? "bg-purple/20 text-purple-light" : "bg-white/[0.04] text-white/50",
                )}
              >
                {r.rank === 1 ? <Crown className="h-4 w-4" /> : r.rank}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-white">{r.handle}</span>
                <span className="block font-mono text-[11px] tabular-nums text-white/35 sm:hidden">
                  {r.n} {r.nLabel}
                </span>
              </span>
              <span className="hidden font-mono text-xs tabular-nums text-white/40 sm:inline">
                {r.n} {r.nLabel}
              </span>
              <span className="shrink-0 text-right font-mono text-sm tabular-nums text-white sm:w-32">
                {fmtHype(r.vol, 2)} <span className="text-xs text-white/40">HYPE</span>
              </span>
            </motion.li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
