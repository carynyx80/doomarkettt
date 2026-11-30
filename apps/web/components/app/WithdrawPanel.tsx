"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Fingerprint, Loader2, ShieldAlert, Sparkles } from "lucide-react";
import { useAccount, useSignTypedData } from "wagmi";
import { formatUnits, tokenAsset, withdrawTypedData } from "@doomarket/shared";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { explorerAddr, explorerTx } from "@/lib/chain";
import { useConfig, usePortfolio } from "@/lib/hooks";
import { useChannel } from "@/lib/ws";
import { shortAddr, timeAgo } from "@/lib/format";
import { Redacted } from "@/components/ui";
import { CopyButton, Field, Panel, Skeleton, inputCls } from "./bits";
import { StatusChip } from "./StatusChip";
import { SealingOverlay } from "./SealingOverlay";
import type { AccountEvent, Me, Withdrawal } from "./types";
import { assetDecimals, assetLabel } from "./types";
import { useEnsureChain } from "./useEnsureChain";
import { big, cleanDecimal, cn, errMsg, isAddress, toWei } from "./util";
import type { ToastKind } from "./Toast";

type Opt = { asset: string; label: string; balance: bigint; decimals: number };

export function WithdrawPanel({ toast }: { toast: (k: ToastKind, t: string, b?: string) => void }) {
  const qc = useQueryClient();
  const cfg = useConfig();
  const pf = usePortfolio();
  const { address } = useAuth();
  const { address: connected } = useAccount();
  const chainId = cfg.data?.chainId ?? 99901;
  const { ensure } = useEnsureChain(chainId);
  const { signTypedDataAsync } = useSignTypedData();

  const list = useQuery({ queryKey: ["my-withdrawals"], queryFn: () => api<{ withdrawals: Withdrawal[] }>("/me/withdrawals"), refetchInterval: 15_000 });

  useChannel<AccountEvent>("account", (e) => {
    if (e?.type !== "withdrawal") return;
    void qc.invalidateQueries({ queryKey: ["my-withdrawals"] });
    void qc.invalidateQueries({ queryKey: ["portfolio"] });
    if (e.status === "CONFIRMED") toast("success", "Withdrawal confirmed on-chain");
    else if (e.status === "FAILED" || e.status === "REJECTED") toast("error", `Withdrawal ${e.status.toLowerCase()}`, "Funds were returned to your balance.");
  });

  const tickers = useMemo(() => new Map((pf.data?.holdings ?? []).map((h) => [h.tokenId, h.ticker])), [pf.data]);
  const options: Opt[] = useMemo(() => {
    const d = pf.data;
    const o: Opt[] = [{ asset: "HYPE", label: "HYPE", balance: big(d?.balances.HYPE), decimals: 18 }];
    if (cfg.data?.usdcAddress) o.push({ asset: "USDC", label: "USDC", balance: big(d?.balances.USDC), decimals: 6 });
    for (const h of d?.holdings ?? [])
      if (h.status === "GRADUATED" && big(h.balance) > 0n) o.push({ asset: tokenAsset(h.tokenId), label: `$${h.ticker}`, balance: big(h.balance), decimals: 18 });
    return o;
  }, [pf.data, cfg.data?.usdcAddress]);

  const [asset, setAsset] = useState("HYPE");
  const [amount, setAmount] = useState("");
  const [dest, setDest] = useState("");
  const opt = options.find((o) => o.asset === asset) ?? options[0];
  const wei = toWei(amount, opt.decimals);
  const destOk = isAddress(dest);
  const sameAsLogin = destOk && !!address && dest.toLowerCase() === address.toLowerCase();
  const over = wei !== null && wei > opt.balance;
  const paper = cfg.data?.mode === "paper";
  const paused = !!cfg.data?.paused.withdrawals;

  const submit = useMutation({
    mutationFn: async () => {
      if (!wei || wei <= 0n || !destOk) throw new Error("Check amount and destination");
      await ensure();
      const me = await api<Me>("/me"); // fresh nonce
      const nonce = BigInt(me.withdrawNonce);
      const expiry = BigInt(Math.floor(Date.now() / 1000) + 15 * 60);
      const destination = dest.trim() as `0x${string}`;
      const signature = await signTypedDataAsync({
        ...withdrawTypedData(chainId),
        message: { asset: opt.asset, amount: wei, destination, nonce, expiry },
      });
      return api<{ id: string; status: string }>("/withdrawals", {
        json: { asset: opt.asset, amount: wei.toString(), destination, nonce: nonce.toString(), expiry: Number(expiry), signature },
      });
    },
    onSuccess: (r) => {
      setAmount("");
      toast("success", r.status === "REVIEW" ? "Withdrawal queued for review" : "Withdrawal queued", r.status === "REVIEW" ? "Large withdrawals are reviewed manually before broadcast." : "It will be broadcast shortly.");
      void qc.invalidateQueries({ queryKey: ["my-withdrawals"] });
      void qc.invalidateQueries({ queryKey: ["portfolio"] });
    },
    onError: (e) => toast("error", "Withdrawal failed", errMsg(e).split("\n")[0]),
  });

  const reason = paused
      ? "Withdrawals are paused"
      : !wei || wei <= 0n
        ? "Enter an amount"
        : over
          ? "Insufficient balance"
          : !destOk
            ? "Enter a destination address"
            : null;

  return (
    <div className="space-y-4">
      <Panel title="Withdraw">
        <div className="relative">
          <SealingOverlay show={submit.isPending} label="Signing & sealing withdrawal…" />
          <div className="space-y-4">
            <Field label="Asset">
              <div className="flex flex-wrap gap-2">
                {options.map((o) => (
                  <button
                    key={o.asset}
                    type="button"
                    onClick={() => {
                      setAsset(o.asset);
                      setAmount("");
                    }}
                    className={cn(
                      "min-h-[44px] rounded-xl border px-3 py-2 text-sm transition",
                      o.asset === opt.asset ? "border-purple bg-purple/20 text-white shadow-glow" : "border-white/[0.08] text-white/60 hover:text-white",
                    )}
                  >
                    <span className="font-medium">{o.label}</span>
                    <span className="ml-2 font-mono text-[11px] tabular-nums text-white/45">{pf.data ? formatUnits(o.balance, o.decimals, 4) : "…"}</span>
                  </button>
                ))}
              </div>
              {options.length === 1 && <p className="mt-1.5 text-[11px] text-white/35">Graduated tokens you hold can be withdrawn as real ERC-20s here.</p>}
            </Field>

            <Field
              label="Amount"
              hint={
                <span className="inline-flex items-center gap-1">
                  available <Redacted reveal={!!pf.data} value={`${formatUnits(opt.balance, opt.decimals, 4)} ${opt.label}`} />
                </span>
              }
              error={over ? "Exceeds your balance" : null}
            >
              <div className="relative">
                <input className={cn(inputCls, "pr-20 font-mono text-lg tabular-nums sm:text-lg")} inputMode="decimal" aria-label="Withdrawal amount" autoComplete="off" placeholder="0.0" value={amount} onChange={(e) => setAmount(cleanDecimal(e.target.value, opt.decimals))} />
                <button
                  type="button"
                  onClick={() => setAmount(formatUnits(opt.balance, opt.decimals, opt.decimals))}
                  className="absolute right-1.5 top-1/2 h-9 -translate-y-1/2 rounded-lg bg-purple/20 px-3 font-mono text-xs text-purple-light hover:bg-purple/30"
                >
                  MAX
                </button>
              </div>
            </Field>

            <Field label="Destination address" error={dest && !destOk ? "Invalid address" : null}>
              <input className={cn(inputCls, "font-mono")} placeholder="0x…" autoCapitalize="none" autoCorrect="off" aria-label="Destination address" value={dest} onChange={(e) => setDest(e.target.value.trim())} spellCheck={false} autoComplete="off" />
            </Field>
            <div className={cn("flex items-start gap-2 rounded-xl border p-3 text-xs", sameAsLogin ? "border-amber-400/25 bg-amber-400/5 text-amber-200/90" : "border-purple/20 bg-purple/[0.06] text-white/60")}>
              {sameAsLogin ? <ShieldAlert className="mt-px h-4 w-4 shrink-0" /> : <Sparkles className="mt-px h-4 w-4 shrink-0 text-purple-light" />}
              <span>
                {sameAsLogin
                  ? "This is the wallet you signed in with. Anyone can link it to this withdrawal on-chain."
                  : "Privacy tip: withdraw to a fresh wallet that has never touched your deposit address."}
                {connected && !dest && (
                  <button type="button" onClick={() => setDest(connected)} className="ml-1 inline-flex min-h-[32px] items-center text-white/50 underline underline-offset-2 hover:text-white">
                    Use connected wallet
                  </button>
                )}
              </span>
            </div>

            <button
              disabled={!!reason || submit.isPending}
              onClick={() => submit.mutate()}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-purple text-sm font-semibold text-white shadow-glow transition hover:shadow-glow-lg disabled:cursor-not-allowed disabled:bg-white/[0.06] disabled:text-white/40 disabled:shadow-none"
            >
              {submit.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Fingerprint className="h-4 w-4" />}
              {reason ?? "Sign & withdraw"}
            </button>
            <p className="text-center text-[11px] text-white/30">
              {paper
                ? "Paper mode: withdrawals are simulated end-to-end; nothing is sent on-chain."
                : "You'll sign an EIP-712 message (no gas). The platform pays the network fee."}
            </p>
          </div>
        </div>
      </Panel>

      <Panel title="Withdrawal queue">
        {list.isLoading ? (
          <Skeleton className="h-20" />
        ) : !list.data?.withdrawals.length ? (
          <p className="py-5 text-center text-sm text-white/40">No withdrawals yet.</p>
        ) : (
          <ul className="divide-y divide-white/[0.04]">
            {list.data.withdrawals.map((w) => (
              <li key={w.id} className="py-3 text-sm">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <Redacted reveal value={`${formatUnits(BigInt(w.amount), assetDecimals(w.asset), 4)} ${assetLabel(w.asset, tickers)}`} className="text-white" />
                  <StatusChip status={w.status} />
                  <span className="flex-1" />
                  <span className="whitespace-nowrap font-mono text-xs tabular-nums text-white/35">{timeAgo(w.at)}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
                  <span className="inline-flex items-center gap-1">
                    <a href={explorerAddr(w.destination)} target="_blank" rel="noreferrer" className="font-mono text-white/45 hover:text-purple-light">
                      to {shortAddr(w.destination)}
                    </a>
                    <CopyButton value={w.destination} label="Copy destination address" />
                  </span>
                  {w.txHash && (
                    <span className="inline-flex items-center gap-1">
                      <a href={explorerTx(w.txHash)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-white/45 hover:text-purple-light">
                        tx {shortAddr(w.txHash, 6)} <ExternalLink className="h-3 w-3" />
                      </a>
                      <CopyButton value={w.txHash} label="Copy transaction hash" />
                    </span>
                  )}
                  {w.error && <span className="w-full break-words text-red-300/80">{w.error}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
