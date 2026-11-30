"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { CheckCircle2, Copy, ExternalLink, FlaskConical, Loader2, ShieldCheck } from "lucide-react";
import { erc20Abi, type Hash } from "viem";
import { useBalance, useBlockNumber, useSendTransaction, useWaitForTransactionReceipt, useWriteContract, useAccount } from "wagmi";
import { formatUnits } from "@doomarket/shared";
import { api } from "@/lib/api";
import { explorerTx } from "@/lib/chain";
import { useConfig } from "@/lib/hooks";
import { useChannel } from "@/lib/ws";
import { fmtHype, shortAddr, timeAgo } from "@/lib/format";
import { ProgressBar, Redacted } from "@/components/ui";
import { CopyButton, Field, Panel, Seg, Skeleton, inputCls } from "./bits";
import { StatusChip } from "./StatusChip";
import type { AccountEvent, Deposit } from "./types";
import { assetDecimals } from "./types";
import { useEnsureChain } from "./useEnsureChain";
import { cleanDecimal, cn, errMsg, toWei } from "./util";
import type { ToastKind } from "./Toast";

type DepAsset = "HYPE" | "USDC";

export function DepositPanel({ toast }: { toast: (k: ToastKind, t: string, b?: string) => void }) {
  const cfg = useConfig();
  const qc = useQueryClient();
  const deposits = useQuery({ queryKey: ["my-deposits"], queryFn: () => api<{ deposits: Deposit[] }>("/me/deposits"), refetchInterval: 20_000 });

  useChannel<AccountEvent>("account", (e) => {
    if (e?.type !== "deposit") return;
    toast("success", "Deposit credited", `${formatUnits(BigInt(e.amount), assetDecimals(e.asset), 4)} ${e.asset} is now in your private balance.`);
    void qc.invalidateQueries({ queryKey: ["my-deposits"] });
    void qc.invalidateQueries({ queryKey: ["portfolio"] });
  });

  if (cfg.isLoading) return <Skeleton className="h-72 rounded-2xl" />;
  const c = cfg.data;

  return (
    <div className="space-y-4">
      {c?.mode === "paper" ? <PaperNotice /> : c ? <LiveDeposit toast={toast} companyWallet={c.companyWallet as `0x${string}`} usdc={c.usdcAddress as `0x${string}` | null} confirmations={c.depositConfirmations} chainId={c.chainId} /> : null}

      <Panel title="Credited deposits">
        {deposits.isLoading ? (
          <Skeleton className="h-20" />
        ) : !deposits.data?.deposits.length ? (
          <p className="py-5 text-center text-sm text-white/40">No deposits yet.</p>
        ) : (
          <ul className="divide-y divide-white/[0.04]">
            {deposits.data.deposits.map((d) => (
              <li key={d.txHash} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
                <Redacted reveal value={`${formatUnits(BigInt(d.amount), assetDecimals(d.asset), 4)} ${d.asset}`} className="text-white" />
                <StatusChip status={d.status} />
                <span className="flex-1" />
                <span className="inline-flex items-center gap-1">
                  <a href={explorerTx(d.txHash)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-xs text-white/45 hover:text-purple-light">
                    {shortAddr(d.txHash, 6)} <ExternalLink className="h-3 w-3" />
                  </a>
                  <CopyButton value={d.txHash} label="Copy transaction hash" />
                </span>
                <span className="whitespace-nowrap text-right font-mono text-xs tabular-nums text-white/35 sm:w-16">{timeAgo(d.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function PaperNotice() {
  return (
    <Panel>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-purple/40 bg-purple/15">
          <FlaskConical className="h-5 w-5 text-purple-light" />
        </div>
        <div>
          <p className="font-display text-lg font-semibold text-white">Paper mode: no real deposits</p>
          <p className="mt-1 text-sm text-white/55">
            DOOMARKET is running on <span className="text-white">Paper HYPE</span>. Every wallet receives <span className="font-mono text-white">100 HYPE</span> the first time it signs in, so you can launch and trade
            risk-free. On-chain deposits are disabled until live mode.
          </p>
          <button disabled className="mt-4 min-h-[44px] w-full cursor-not-allowed rounded-xl bg-white/[0.06] px-4 text-sm text-white/40 sm:w-auto">
            On-chain deposit disabled
          </button>
        </div>
      </div>
    </Panel>
  );
}

function LiveDeposit({
  toast,
  companyWallet,
  usdc,
  confirmations,
  chainId,
}: {
  toast: (k: ToastKind, t: string, b?: string) => void;
  companyWallet: `0x${string}`;
  usdc: `0x${string}` | null;
  confirmations: number;
  chainId: number;
}) {
  const { address } = useAccount();
  const [asset, setAsset] = useState<DepAsset>("HYPE");
  const [amount, setAmount] = useState("");
  const [hash, setHash] = useState<Hash | null>(null);
  const [sentAsset, setSentAsset] = useState<DepAsset>("HYPE");
  const { ensure, wrongChain, switching } = useEnsureChain(chainId);
  const send = useSendTransaction();
  const write = useWriteContract();

  const nativeBal = useBalance({ address, chainId: chainId as 99901, query: { enabled: !!address } });
  const decimals = asset === "USDC" ? 6 : 18;
  const wei = toWei(amount, decimals);

  const receipt = useWaitForTransactionReceipt({ hash: hash ?? undefined, chainId: chainId as 99901, query: { enabled: !!hash } });
  const block = useBlockNumber({ watch: !!hash, chainId: chainId as 99901, query: { enabled: !!hash } });
  const mined = receipt.data?.blockNumber;
  const confs = mined && block.data ? Math.max(0, Math.min(confirmations, Number(block.data - mined) + 1)) : 0;
  const failed = receipt.data?.status === "reverted";
  const done = confs >= confirmations && !failed;

  useEffect(() => {
    if (done && hash) toast("info", "Confirmed on-chain", "Your private balance will be credited in a moment.");
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  const busy = send.isPending || write.isPending || switching;

  const deposit = async () => {
    if (!wei || wei <= 0n) return;
    try {
      await ensure();
      const h =
        asset === "HYPE"
          ? await send.sendTransactionAsync({ to: companyWallet, value: wei, chainId: chainId as 99901 })
          : await write.writeContractAsync({ address: usdc!, abi: erc20Abi, functionName: "transfer", args: [companyWallet, wei], chainId: chainId as 99901 });
      setSentAsset(asset);
      setHash(h);
      setAmount("");
    } catch (e) {
      toast("error", "Deposit not sent", errMsg(e).split("\n")[0]);
    }
  };

  const copy = () => {
    void navigator.clipboard?.writeText(companyWallet);
    toast("info", "Address copied");
  };

  return (
    <Panel title="Deposit on-chain">
      <div className="grid gap-5 md:grid-cols-[1fr_260px]">
        <div className="space-y-4">
          {usdc && (
            <Seg<DepAsset>
              value={asset}
              onChange={(v) => {
                setAsset(v);
                setAmount("");
              }}
              options={[
                { v: "HYPE", label: "HYPE" },
                { v: "USDC", label: "USDC" },
              ]}
            />
          )}
          <Field label="Amount" hint={asset === "HYPE" && nativeBal.data ? `wallet: ${fmtHype(nativeBal.data.value)} HYPE` : undefined}>
            <div className="relative">
              <input className={cn(inputCls, "pr-16 font-mono text-lg tabular-nums sm:text-lg")} inputMode="decimal" aria-label="Deposit amount" autoComplete="off" placeholder="0.0" value={amount} onChange={(e) => setAmount(cleanDecimal(e.target.value, decimals))} />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-white/40">{asset}</span>
            </div>
          </Field>
          <button
            disabled={!wei || wei <= 0n || busy}
            onClick={deposit}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-purple text-sm font-semibold text-white shadow-glow transition hover:shadow-glow-lg disabled:cursor-not-allowed disabled:bg-white/[0.06] disabled:text-white/40 disabled:shadow-none"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {switching ? "Switching to Elysium…" : busy ? "Confirm in your wallet…" : wrongChain ? `Switch to Elysium & deposit` : `Deposit ${asset}`}
          </button>
          <p className="flex items-start gap-1.5 text-[11px] text-white/40">
            <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-purple-light" />
            Send from the wallet you signed in with. Deposits are credited after {confirmations} confirmations and are visible only to you.
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-ink p-4">
          <p className="text-[11px] uppercase tracking-[0.16em] text-white/35">Company wallet</p>
          <button onClick={copy} className="mt-1 flex min-h-[44px] w-full items-center justify-between gap-2 text-left font-mono text-xs text-white/80 hover:text-white" aria-label="Copy company wallet address">
            <span className="min-w-0 break-all">{companyWallet}</span> <Copy className="h-3.5 w-3.5 shrink-0 text-white/40" />
          </button>
          <p className="mt-2 text-[11px] text-white/35">Elysium · chain {chainId}</p>
        </div>
      </div>

      {hash && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-5 rounded-xl border border-purple/30 bg-purple/[0.06] p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm text-white">
              {failed ? (
                <span className="text-red-300">Transaction reverted</span>
              ) : done ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-purple-light" /> Confirmed. Crediting {sentAsset}…
                </>
              ) : (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-purple-light" /> {mined ? "Confirming" : "Waiting for inclusion"}
                </>
              )}
            </p>
            <span className="font-mono text-xs tabular-nums text-white/60">
              {confs}/{confirmations}
            </span>
          </div>
          <ProgressBar bps={Math.round((confs / Math.max(1, confirmations)) * 10_000)} className="mt-3" />
          <a href={explorerTx(hash)} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] text-white/45 hover:text-purple-light">
            {shortAddr(hash, 8)} <ExternalLink className="h-3 w-3" />
          </a>
        </motion.div>
      )}
    </Panel>
  );
}
