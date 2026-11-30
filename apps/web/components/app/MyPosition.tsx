"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { usePortfolio } from "@/lib/hooks";
import { useChannel } from "@/lib/ws";
import { fmtHype, fmtTokens, timeAgo } from "@/lib/format";
import { Redacted } from "@/components/ui";
import { Panel, Skeleton } from "./bits";
import { SignInButton } from "./AuthGate";
import type { AccountEvent, MyTrade } from "./types";
import { big, cn } from "./util";

/** Viewer's own position for a token. Decrypts when signed in; ████ otherwise. */
export function MyPosition({ tokenId, ticker, livePrice }: { tokenId: string; ticker: string; livePrice: string }) {
  const { status } = useAuth();
  const authed = status === "authed";
  const qc = useQueryClient();
  const pf = usePortfolio();
  const trades = useQuery({
    queryKey: ["my-trades", tokenId],
    queryFn: () => api<{ trades: MyTrade[] }>(`/me/trades?tokenId=${encodeURIComponent(tokenId)}`),
    enabled: authed,
  });

  useChannel<AccountEvent>(
    "account",
    (e) => {
      if (e?.type === "trade" && e.tokenId === tokenId) {
        void qc.invalidateQueries({ queryKey: ["my-trades", tokenId] });
        void qc.invalidateQueries({ queryKey: ["portfolio"] });
      }
    },
    authed,
  );

  const h = pf.data?.holdings.find((x) => x.tokenId === tokenId);
  const bal = big(h?.balance);
  // revalue with the live price so it moves with ticks
  const value = (bal * big(livePrice || h?.priceHype)) / 10n ** 18n;
  const cost = big(h?.costHype);
  const proceeds = big(h?.proceedsHype);
  const pnl = value + proceeds - cost;
  const pnlPct = cost > 0n ? Number((pnl * 10000n) / cost) / 100 : null;
  const reveal = authed && !!pf.data;

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <KeyRound className="h-3.5 w-3.5" /> Your position
        </span>
      }
      action={authed ? <span className="text-[11px] text-purple-light">decrypted for you</span> : null}
    >
      <div className="grid grid-cols-3 gap-3">
        <Cell label="Balance" reveal={reveal} value={`${fmtTokens(bal)}`} sub={ticker} />
        <Cell label="Value" reveal={reveal} value={fmtHype(value)} sub="HYPE" />
        <Cell
          label="PnL"
          reveal={reveal}
          value={`${pnl > 0n ? "+" : ""}${fmtHype(pnl)}`}
          sub={pnlPct !== null ? `${pnlPct > 0 ? "+" : ""}${pnlPct.toFixed(1)}%` : "HYPE"}
          tone={reveal ? (pnl > 0n ? "up" : pnl < 0n ? "down" : undefined) : undefined}
        />
      </div>

      {!authed ? (
        <div className="mt-4">
          <SignInButton full />
        </div>
      ) : (
        <div className="mt-5">
          <p className="mb-2 text-[11px] uppercase tracking-[0.16em] text-white/35">Your trades</p>
          {trades.isLoading ? (
            <Skeleton className="h-16" />
          ) : !trades.data?.trades.length ? (
            <p className="text-xs text-white/40">You haven&apos;t traded this token yet.</p>
          ) : (
            <ul className="max-h-56 space-y-1 overflow-y-auto pr-1">
              {trades.data.trades.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.02] px-2.5 py-1.5 text-xs">
                  <span className={cn("w-9 font-semibold uppercase", t.side === "buy" ? "text-purple-light" : "text-white/60")}>{t.side}</span>
                  <span className="flex-1 truncate font-mono tabular-nums text-white/80">
                    {fmtTokens(t.tokenAmount)} for {fmtHype(t.hypeAmount)} HYPE
                  </span>
                  <span className="font-mono text-white/35">{timeAgo(t.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Panel>
  );
}

function Cell({ label, value, sub, reveal, tone }: { label: string; value: string; sub?: string; reveal: boolean; tone?: "up" | "down" }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-[0.16em] text-white/35">{label}</p>
      <Redacted value={value} reveal={reveal} className={cn("block truncate text-base", tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-white")} />
      {sub && <p className={cn("truncate font-mono text-[11px]", tone === "up" ? "text-up/80" : tone === "down" ? "text-down/80" : "text-white/35")}>{reveal ? sub : "███"}</p>}
    </div>
  );
}
