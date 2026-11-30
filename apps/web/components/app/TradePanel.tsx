"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Info, Lock, Settings2 } from "lucide-react";
import type { PublicToken } from "@doomarket/shared";
import { formatUnits } from "@doomarket/shared";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useConfig, usePortfolio } from "@/lib/hooks";
import { fmtHype, fmtPrice, fmtTokens } from "@/lib/format";
import { Redacted } from "@/components/ui";
import { SignInButton } from "./AuthGate";
import { SealingOverlay } from "./SealingOverlay";
import type { Quote, TradeResult } from "./types";
import { cleanDecimal, cn, errMsg, toWei } from "./util";
import type { ToastKind } from "./Toast";

const SLIPPAGES = [50, 100, 200, 500];

export function TradePanel({ token, toast }: { token: PublicToken; toast: (k: ToastKind, title: string, body?: string) => void }) {
  const { status } = useAuth();
  const authed = status === "authed";
  const qc = useQueryClient();
  const cfg = useConfig();
  const pf = usePortfolio();

  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [amount, setAmount] = useState("");
  const [slip, setSlip] = useState(100);
  const [custom, setCustom] = useState("");
  const [showSlip, setShowSlip] = useState(false);

  const hypeBal = pf.data ? BigInt(pf.data.balances.HYPE) : null;
  const holding = pf.data?.holdings.find((h) => h.tokenId === token.id);
  const tokenBal = pf.data ? BigInt(holding?.balance ?? "0") : null;
  const balance = side === "buy" ? hypeBal : tokenBal;

  const amountWei = toWei(amount);
  const [debounced, setDebounced] = useState<bigint | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(amountWei), 350);
    return () => clearTimeout(id);
  }, [amountWei?.toString()]); // eslint-disable-line react-hooks/exhaustive-deps

  const closed = token.status !== "LIVE";
  const paused = !!cfg.data?.paused.trading;

  const quote = useQuery({
    queryKey: ["quote", token.id, side, debounced?.toString() ?? ""],
    queryFn: () => api<Quote>(`/tokens/${token.id}/quote?side=${side}&amount=${debounced!.toString()}`),
    enabled: !!debounced && debounced > 0n && !closed,
    refetchInterval: 5_000,
    retry: false,
    placeholderData: (prev) => prev,
  });
  const stale = !amountWei || debounced?.toString() !== amountWei.toString();
  const q = quote.data && !stale ? quote.data : null;
  const minOut = q ? (BigInt(q.out) * BigInt(10_000 - slip)) / 10_000n : null;

  const insufficient = amountWei !== null && balance !== null && amountWei > balance;

  const trade = useMutation({
    mutationFn: async () => {
      if (!amountWei || amountWei <= 0n || minOut === null) throw new Error("Enter an amount");
      // keep the overlay visible long enough to read
      const [r] = await Promise.all([
        api<TradeResult>(`/tokens/${token.id}/trade`, { json: { side, amount: amountWei.toString(), minOut: minOut.toString() } }),
        new Promise((res) => setTimeout(res, 900)),
      ]);
      return r;
    },
    onSuccess: (r) => {
      setAmount("");
      const refund = BigInt(r.refund);
      toast(
        "success",
        r.side === "buy" ? `Bought ${fmtTokens(r.tokenAmount)} $${token.ticker}` : `Sold ${fmtTokens(r.tokenAmount)} $${token.ticker}`,
        `${r.side === "buy" ? "Spent" : "Received"} ${fmtHype(r.hypeAmount)} HYPE · fee ${fmtHype(r.fee)}${refund > 0n ? ` · refunded ${fmtHype(refund)}` : ""}${r.graduating ? " · Curve complete, graduating!" : ""}`,
      );
      void qc.invalidateQueries({ queryKey: ["portfolio"] });
      void qc.invalidateQueries({ queryKey: ["my-trades", token.id] });
      void qc.invalidateQueries({ queryKey: ["token", token.id] });
      void qc.invalidateQueries({ queryKey: ["candles", token.id] });
    },
    onError: (e) => {
      const msg = e instanceof ApiError && e.code === "SLIPPAGE" ? "Price moved beyond your slippage. Try again or raise slippage." : errMsg(e);
      toast("error", "Order not filled", msg);
    },
  });

  const setPct = (pct: number) => {
    if (balance === null) return;
    const v = (balance * BigInt(pct)) / 100n;
    setAmount(formatUnits(v, 18, side === "buy" ? 6 : 4));
  };

  const fee = cfg.data ? cfg.data.tradeFeeBps + cfg.data.creatorFeeBps : null;
  const disabledReason = closed
    ? token.status === "GRADUATED"
      ? "Graduated: trading moved to the DEX"
      : "Graduating: trading paused"
    : paused
      ? "Trading is paused"
      : !amountWei || amountWei <= 0n
        ? "Enter an amount"
        : insufficient
          ? "Insufficient balance"
          : quote.isError
            ? errMsg(quote.error)
            : !q
              ? "Getting quote…"
              : null;

  const slipOptions = useMemo(() => SLIPPAGES, []);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-ink-800 p-4 sm:p-5">
      <SealingOverlay show={trade.isPending} />

      {/* side switch */}
      <div className="relative mb-4 grid grid-cols-2 rounded-xl bg-white/[0.04] p-1">
        {(["buy", "sell"] as const).map((s) => (
          <button
            key={s}
            onClick={() => {
              setSide(s);
              setAmount("");
            }}
            className={cn("relative z-10 rounded-lg py-2 text-sm font-semibold capitalize transition", side === s ? "text-white" : "text-white/45 hover:text-white/80")}
          >
            {side === s && <motion.span layoutId="trade-side" className="absolute inset-0 -z-10 rounded-lg bg-purple shadow-glow" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            {s}
          </button>
        ))}
      </div>

      {/* amount */}
      <div className="rounded-xl border border-white/[0.08] bg-ink p-3 focus-within:border-purple/60">
        <div className="mb-1 flex items-center justify-between text-[11px] text-white/40">
          <span>{side === "buy" ? "You pay" : "You sell"}</span>
          <span className="flex items-center gap-1">
            Balance:{" "}
            {authed && balance !== null ? (
              <Redacted reveal value={side === "buy" ? `${fmtHype(balance)} HYPE` : `${fmtTokens(balance)} ${token.ticker}`} className="text-white/70" />
            ) : (
              <Redacted value="00000000" className="text-white/30" />
            )}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={amount}
            onChange={(e) => setAmount(cleanDecimal(e.target.value))}
            inputMode="decimal"
            placeholder="0.0"
            className="min-w-0 flex-1 bg-transparent font-mono text-2xl tabular-nums text-white placeholder:text-white/20 outline-none"
          />
          <span className="shrink-0 rounded-lg bg-white/[0.05] px-2 py-1 font-mono text-xs text-white/70">{side === "buy" ? "HYPE" : `$${token.ticker}`}</span>
        </div>
        <div className="mt-2.5 grid grid-cols-4 gap-1.5">
          {[25, 50, 75, 100].map((p) => (
            <button
              key={p}
              disabled={!authed || balance === null || balance === 0n}
              onClick={() => setPct(p)}
              className="rounded-lg border border-white/[0.06] py-1 font-mono text-[11px] text-white/55 transition hover:border-purple/50 hover:text-white disabled:opacity-30"
            >
              {p === 100 ? "MAX" : `${p}%`}
            </button>
          ))}
        </div>
      </div>

      {/* slippage */}
      <div className="mt-3">
        <button onClick={() => setShowSlip((v) => !v)} className="flex w-full items-center justify-between text-xs text-white/50 hover:text-white/80">
          <span className="flex items-center gap-1.5">
            <Settings2 className="h-3.5 w-3.5" /> Max slippage
          </span>
          <span className="font-mono tabular-nums text-white/80">{(slip / 100).toFixed(slip % 100 ? (slip % 10 ? 2 : 1) : 0)}%</span>
        </button>
        <AnimatePresence initial={false}>
          {showSlip && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="mt-2 flex gap-1.5">
                {slipOptions.map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      setSlip(s);
                      setCustom("");
                    }}
                    className={cn(
                      "flex-1 rounded-lg border py-1.5 font-mono text-xs transition",
                      slip === s && !custom ? "border-purple bg-purple/20 text-white" : "border-white/[0.06] text-white/55 hover:text-white",
                    )}
                  >
                    {s / 100}%
                  </button>
                ))}
                <div className={cn("flex flex-1 items-center rounded-lg border px-2", custom ? "border-purple bg-purple/20" : "border-white/[0.06]")}>
                  <input
                    value={custom}
                    onChange={(e) => {
                      const v = cleanDecimal(e.target.value, 2);
                      setCustom(v);
                      const n = Number(v);
                      if (v && isFinite(n) && n > 0 && n <= 50) setSlip(Math.round(n * 100));
                    }}
                    placeholder="Custom"
                    inputMode="decimal"
                    className="w-full min-w-0 bg-transparent py-1.5 font-mono text-xs text-white placeholder:text-white/30 outline-none"
                  />
                  <span className="text-xs text-white/40">%</span>
                </div>
              </div>
              {slip > 1000 && <p className="mt-1.5 text-[11px] text-amber-300">High slippage: you may get a much worse price.</p>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* quote */}
      <div className="mt-4 space-y-1.5 rounded-xl bg-white/[0.02] p-3 text-xs">
        <Row label="You receive" value={q ? (side === "buy" ? `${fmtTokens(q.out)} $${token.ticker}` : `${fmtHype(q.out)} HYPE`) : "—"} strong loading={quote.isFetching && !!amountWei} />
        <Row label="Minimum received" value={minOut !== null ? (side === "buy" ? `${fmtTokens(minOut)}` : `${fmtHype(minOut)} HYPE`) : "—"} />
        <Row label={`Fee${fee !== null ? ` (${fee / 100}%)` : ""}`} value={q ? `${fmtHype(q.fee)} HYPE` : "—"} />
        <Row label="Price after" value={q ? fmtPrice(q.priceAfter) : "—"} />
        {q && BigInt(q.refund) > 0n && <Row label="Refund (curve cap)" value={`${fmtHype(q.refund)} HYPE`} />}
      </div>

      {cfg.data && cfg.data.antiSniperWindowMinutes > 0 && side === "buy" && Date.now() - new Date(token.liveAt).getTime() < cfg.data.antiSniperWindowMinutes * 60_000 && (
        <p className="mt-2 flex items-start gap-1.5 text-[11px] text-amber-300/90">
          <Info className="mt-px h-3 w-3 shrink-0" /> Anti-sniper window: buys capped at {cfg.data.antiSniperMaxBuyHype} HYPE for the first {cfg.data.antiSniperWindowMinutes} min.
        </p>
      )}

      <div className="mt-4">
        {!authed ? (
          <SignInButton full className="h-12" />
        ) : (
          <button
            disabled={!!disabledReason || trade.isPending}
            onClick={() => trade.mutate()}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-purple text-sm font-semibold text-white shadow-glow transition hover:shadow-glow-lg active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-white/[0.06] disabled:text-white/40 disabled:shadow-none"
          >
            <Lock className="h-4 w-4" />
            {disabledReason ?? `Seal ${side} order`}
          </button>
        )}
      </div>
      <p className="mt-2.5 text-center text-[11px] text-white/30">Orders are private. Only price moves are public.</p>
    </div>
  );
}

function Row({ label, value, strong, loading }: { label: string; value: string; strong?: boolean; loading?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-white/40">{label}</span>
      <span className={cn("truncate font-mono tabular-nums", strong ? "text-sm text-white" : "text-white/70", loading && "animate-pulse")}>{value}</span>
    </div>
  );
}
