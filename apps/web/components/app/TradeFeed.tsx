"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, Radio } from "lucide-react";
import type { FeedItem } from "@doomarket/shared";
import { api } from "@/lib/api";
import { useChannel } from "@/lib/ws";
import { timeAgo } from "@/lib/format";
import { Redacted } from "@/components/ui";
import { Panel, Skeleton } from "./bits";
import { cn } from "./util";

type Keyed = FeedItem & { k: string };

/** Anonymous trade feed: side + time only. Wallets and sizes are ████. */
export function TradeFeed({ tokenId }: { tokenId: string }) {
  const qc = useQueryClient();
  const key = ["feed", tokenId] as const;
  const q = useQuery({
    queryKey: key,
    queryFn: async () => {
      const r = await api<{ feed: FeedItem[] }>(`/feed?tokenId=${encodeURIComponent(tokenId)}&limit=40`);
      return r.feed.map((f, i): Keyed => ({ ...f, k: `${f.at}-${i}` }));
    },
    staleTime: 30_000,
  });

  useChannel<FeedItem>("feed", (f) => {
    if (f?.tokenId !== tokenId) return;
    qc.setQueryData<Keyed[]>(key, (old) => [{ ...f, k: `${f.at}-${Math.random().toString(36).slice(2)}` }, ...(old ?? [])].slice(0, 60));
  });

  // re-render relative times
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 10_000);
    return () => clearInterval(id);
  }, []);

  return (
    <Panel
      title="Trades"
      action={
        <span className="inline-flex items-center gap-1.5 text-[11px] text-white/40">
          <Radio className="h-3 w-3 animate-pulse text-purple-light" /> live · anonymous
        </span>
      }
    >
      {q.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-9" />
          ))}
        </div>
      ) : !q.data?.length ? (
        <p className="py-6 text-center text-sm text-white/40">No trades yet. The first order sets the tone.</p>
      ) : (
        <ul className="max-h-[360px] space-y-1 overflow-y-auto overscroll-contain pr-1 sm:max-h-[420px]">
          <AnimatePresence initial={false}>
            {q.data.map((f) => (
              <motion.li
                key={f.k}
                layout
                initial={{ opacity: 0, y: -8, backgroundColor: "rgba(124,58,237,0.18)" }}
                animate={{ opacity: 1, y: 0, backgroundColor: "rgba(124,58,237,0)" }}
                transition={{ duration: 0.6 }}
                className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto_auto] items-center gap-2 rounded-lg px-2 py-2 text-xs sm:gap-3"
              >
                <span className={cn("inline-flex items-center gap-1 font-semibold uppercase", f.side === "buy" ? "text-purple-light" : "text-white/60")}>
                  {f.side === "buy" ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                  {f.side}
                </span>
                <span className="min-w-0 overflow-hidden">
                  <Redacted value="0x00000000" className="text-white/25" />
                </span>
                <Redacted value="000000" className="hidden text-white/25 min-[360px]:inline" />
                <span className="whitespace-nowrap text-right font-mono tabular-nums text-white/40">{timeAgo(f.at)}</span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </Panel>
  );
}
