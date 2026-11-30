"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, ExternalLink, Eye, EyeOff, Loader2, RefreshCw, ShieldAlert, ShieldCheck, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fmtHype, shortAddr, timeAgo } from "@/lib/format";
import { explorerAddr, explorerTx } from "@/lib/chain";
import { formatUnits } from "@doomarket/shared";
import { CopyButton, PageTitle, Panel, Skeleton, Toggle, Field, inputCls, Empty } from "@/components/app/bits";
import { SignInButton } from "@/components/app/AuthGate";
import { StatusChip } from "@/components/app/StatusChip";
import { useToasts } from "@/components/app/Toast";
import type { AdminOverview, ReconcileResult, RuntimeSettings } from "@/components/app/types";
import { assetDecimals, assetLabel } from "@/components/app/types";
import { big, cn, errMsg } from "@/components/app/util";

const OVERVIEW = ["admin", "overview"] as const;

export default function AdminPage() {
  const { isAdmin, status } = useAuth();
  if (status !== "authed")
    return (
      <div className="mx-auto max-w-md py-12 text-center sm:py-20">
        <ShieldAlert className="mx-auto mb-4 h-8 w-8 text-purple-light" />
        <p className="font-display text-xl text-white">Admin console</p>
        <p className="mt-1 mb-6 text-sm text-white/50">Sign in with an admin wallet to continue.</p>
        <SignInButton />
      </div>
    );
  if (!isAdmin)
    return (
      <div className="mx-auto max-w-md py-12 text-center sm:py-24">
        <p className="font-mono text-6xl font-semibold tracking-tightest text-white/10">403</p>
        <p className="mt-4 font-display text-xl text-white">Not authorized</p>
        <p className="mt-1 text-sm text-white/50">This wallet is not on the admin list.</p>
        <Link href="/app" className="mt-4 inline-flex min-h-[44px] items-center text-sm text-purple-light hover:underline">
          Back to Explore
        </Link>
      </div>
    );
  return <AdminConsole />;
}

function AdminConsole() {
  const qc = useQueryClient();
  const { toast, toasts } = useToasts();
  const q = useQuery({ queryKey: OVERVIEW, queryFn: () => api<AdminOverview>("/admin/overview"), refetchInterval: 15_000 });
  const invalidate = () => qc.invalidateQueries({ queryKey: OVERVIEW });

  const settings = useMutation({
    mutationFn: (patch: Partial<RuntimeSettings>) => api<RuntimeSettings>("/admin/settings", { method: "PATCH", json: patch }),
    onSuccess: () => {
      toast("success", "Settings saved");
      void invalidate();
      void qc.invalidateQueries({ queryKey: ["config"] });
    },
    onError: (e) => toast("error", "Couldn't save settings", errMsg(e)),
  });

  const reconcile = useMutation({
    mutationFn: () => api<ReconcileResult>("/admin/reconcile", { method: "POST" }),
    onSuccess: (r) => {
      toast(r.ok ? "success" : "error", r.ok ? "Reconciliation passed" : "Reconciliation FAILED: withdrawals auto-paused");
      void invalidate();
    },
    onError: (e) => toast("error", "Reconciliation error", errMsg(e)),
  });

  const review = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "approve" | "reject" }) =>
      api(`/admin/withdrawals/${id}/${action}`, { method: "POST", json: action === "reject" ? { reason: "Rejected by admin" } : {} }),
    onSuccess: (_d, v) => {
      toast("success", v.action === "approve" ? "Withdrawal approved" : "Withdrawal rejected");
      void invalidate();
    },
    onError: (e) => toast("error", "Action failed", errMsg(e)),
  });

  const retry = useMutation({
    mutationFn: (tokenId: string) => api<{ step: string; lastError: string | null }>(`/admin/graduations/${tokenId}/retry`, { method: "POST" }),
    onSuccess: (r) => {
      toast(r.lastError ? "error" : "success", `Graduation step: ${r.step}`, r.lastError ?? undefined);
      void invalidate();
    },
    onError: (e) => toast("error", "Retry failed", errMsg(e)),
  });

  const hide = useMutation({
    mutationFn: ({ id, hidden }: { id: string; hidden: boolean }) => api(`/admin/tokens/${id}/hide`, { json: { hidden } }),
    onSuccess: (_d, v) => {
      toast("success", v.hidden ? "Token hidden" : "Token visible");
      void invalidate();
      void qc.invalidateQueries({ queryKey: ["tokens"] });
    },
    onError: (e) => toast("error", "Couldn't update token", errMsg(e)),
  });

  const d = q.data;
  if (q.isLoading)
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4">
        <Skeleton className="h-10 w-48" />
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  if (!d) return <Empty title="Couldn't load admin overview" body={errMsg(q.error)} />;

  const s = d.settings;
  const bal = d.companyBalanceHype ? big(d.companyBalanceHype) : null;
  const liab = big(d.liabilitiesHype);
  const solvent = bal === null ? null : bal >= liab;
  const last = s.lastReconciliation;
  const tickers = new Map(d.tokens.map((t) => [t.id, t.ticker]));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4">
      <PageTitle
        title="Admin"
        sub={
          <>
            Mode <span className="font-mono uppercase text-purple-light">{d.mode}</span> · {d.users} users · {d.tokens.length} recent tokens
          </>
        }
        right={
          <button onClick={() => void q.refetch()} className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-xl border border-white/10 px-3 text-sm text-white/70 hover:text-white">
            <RefreshCw className={cn("h-4 w-4", q.isFetching && "animate-spin")} /> Refresh
          </button>
        }
      />

      {/* Kill switches */}
      <Panel title="Kill switches">
        <div className="grid gap-3 md:grid-cols-3">
          {(
            [
              ["pauseLaunches", "Pause launches"],
              ["pauseTrading", "Pause trading"],
              ["pauseWithdrawals", "Pause withdrawals"],
            ] as const
          ).map(([k, label]) => (
            <div key={k} className={cn("flex items-center justify-between rounded-xl border px-4 py-3", s[k] ? "border-amber-400/30 bg-amber-400/5" : "border-white/[0.06] bg-ink")}>
              <div>
                <p className="text-sm text-white">{label}</p>
                <p className={cn("font-mono text-[11px] uppercase", s[k] ? "text-amber-300" : "text-white/35")}>{s[k] ? "paused" : "running"}</p>
              </div>
              <Toggle label={label} checked={s[k]} disabled={settings.isPending} onChange={(v) => settings.mutate({ [k]: v })} />
            </div>
          ))}
        </div>
        {s.reconciliationPaused && (
          <p className="mt-3 flex items-center gap-2 text-xs text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5" /> Withdrawals were auto-paused by a failed reconciliation.
          </p>
        )}
      </Panel>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Panel title="Company wallet">
          <p className="font-mono text-2xl tabular-nums text-white">{bal === null ? "—" : `${fmtHype(bal, 2)}`}</p>
          <p className="text-xs text-white/40">on-chain HYPE {d.mode === "paper" && "(paper mode: n/a)"}</p>
          <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-3 text-sm">
            <span className="text-white/50">User liabilities</span>
            <span className="font-mono tabular-nums text-white">{fmtHype(liab, 2)}</span>
          </div>
          {solvent !== null && (
            <p className={cn("mt-2 flex items-center gap-1.5 text-xs", solvent ? "text-purple-light" : "text-amber-300")}>
              {solvent ? <ShieldCheck className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
              {solvent ? "Fully backed" : "Liabilities exceed balance"}
            </p>
          )}
          <span className="mt-2 inline-flex items-center gap-1">
            <a href={explorerAddr(d.companyWallet)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-xs text-white/40 hover:text-purple-light">
              {shortAddr(d.companyWallet)} <ExternalLink className="h-3 w-3" />
            </a>
            <CopyButton value={d.companyWallet} label="Copy company wallet" />
          </span>
        </Panel>

        <Panel title="Platform fees">
          {d.platformFees.length === 0 ? (
            <p className="text-sm text-white/40">No fees collected yet.</p>
          ) : (
            <ul className="space-y-2">
              {d.platformFees.map((f) => (
                <li key={f.asset} className="flex items-center justify-between text-sm">
                  <span className="text-white/60">{assetLabel(f.asset, tickers)}</span>
                  <span className="font-mono tabular-nums text-white">{formatUnits(big(f.amount), assetDecimals(f.asset), 4)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Reconciliation"
          action={
            <button
              onClick={() => reconcile.mutate()}
              disabled={reconcile.isPending}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-purple px-3 text-xs font-medium text-white shadow-glow disabled:opacity-60"
            >
              {reconcile.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Run
            </button>
          }
        >
          {last ? (
            <>
              <p className={cn("flex items-center gap-2 text-lg font-medium", last.ok ? "text-white" : "text-amber-300")}>
                {last.ok ? <CheckCircle2 className="h-5 w-5 text-purple-light" /> : <XCircle className="h-5 w-5" />}
                {last.ok ? "Balanced" : "Mismatch"}
              </p>
              <p className="text-xs text-white/40">{timeAgo(last.at)}</p>
              <ReconAssets details={reconcile.data ?? (last.details as ReconcileResult | undefined)} tickers={tickers} />
            </>
          ) : (
            <p className="text-sm text-white/40">Never run.</p>
          )}
        </Panel>
      </div>

      <FeeEditor settings={s} saving={settings.isPending} onSave={(p) => settings.mutate(p)} />

      {/* Review queue */}
      <Panel title={`Manual review queue · ${d.reviewQueue.length}`}>
        {d.reviewQueue.length === 0 ? (
          <p className="text-sm text-white/40">Queue is empty.</p>
        ) : (
          <>
          <ul className="space-y-2 lg:hidden">
            {d.reviewQueue.map((w) => {
              const busy = review.isPending && review.variables?.id === w.id;
              return (
                <li key={w.id} className="rounded-xl border border-white/[0.06] bg-ink p-3 text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate font-mono tabular-nums text-white">
                      {formatUnits(big(w.amount), assetDecimals(w.asset), 4)} <span className="text-white/60">{assetLabel(w.asset, tickers)}</span>
                    </span>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-white/45">{timeAgo(w.at)}</span>
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                    <div className="min-w-0">
                      <dt className="uppercase tracking-wider text-white/35">User</dt>
                      <dd className="flex items-center gap-1 font-mono text-white/70">
                        {shortAddr(w.address)} <CopyButton value={w.address} label="Copy user address" />
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="uppercase tracking-wider text-white/35">Destination</dt>
                      <dd className="flex items-center gap-1 font-mono">
                        <a href={explorerAddr(w.destination)} target="_blank" rel="noreferrer" className="text-white/60 hover:text-purple-light">
                          {shortAddr(w.destination)}
                        </a>
                        <CopyButton value={w.destination} label="Copy destination address" />
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button disabled={busy} onClick={() => review.mutate({ id: w.id, action: "approve" })} className="min-h-[44px] rounded-lg bg-purple text-sm text-white disabled:opacity-50">
                      Approve
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => confirm("Reject and refund this withdrawal?") && review.mutate({ id: w.id, action: "reject" })}
                      className="min-h-[44px] rounded-lg border border-white/10 text-sm text-white/70 hover:text-white disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="hidden lg:block">
            <table className="w-full text-sm">
              <thead className="text-left text-[11px] uppercase tracking-wider text-white/35">
                <tr>
                  <th className="pb-2 font-normal">User</th>
                  <th className="pb-2 font-normal">Asset</th>
                  <th className="pb-2 text-right font-normal">Amount</th>
                  <th className="pb-2 font-normal">Destination</th>
                  <th className="pb-2 font-normal">Requested</th>
                  <th className="pb-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {d.reviewQueue.map((w) => {
                  const busy = review.isPending && review.variables?.id === w.id;
                  return (
                    <tr key={w.id}>
                      <td className="py-2.5 font-mono text-xs text-white/70">{shortAddr(w.address)}</td>
                      <td className="py-2.5 text-white/80">{assetLabel(w.asset, tickers)}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-white">{formatUnits(big(w.amount), assetDecimals(w.asset), 4)}</td>
                      <td className="py-2.5">
                        <a href={explorerAddr(w.destination)} target="_blank" rel="noreferrer" className="font-mono text-xs text-white/60 hover:text-purple-light">
                          {shortAddr(w.destination)}
                        </a>
                      </td>
                      <td className="py-2.5 text-xs text-white/45">{timeAgo(w.at)}</td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex gap-2">
                          <button disabled={busy} onClick={() => review.mutate({ id: w.id, action: "approve" })} className="rounded-lg bg-purple px-3 py-1 text-xs text-white disabled:opacity-50">
                            Approve
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => confirm("Reject and refund this withdrawal?") && review.mutate({ id: w.id, action: "reject" })}
                            className="rounded-lg border border-white/10 px-3 py-1 text-xs text-white/70 hover:text-white disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </Panel>

      {/* Graduations */}
      <Panel title="Graduations">
        {d.graduations.length === 0 ? (
          <p className="text-sm text-white/40">No graduations yet.</p>
        ) : (
          <div className="space-y-2">
            {d.graduations.map((g) => (
              <div key={g.tokenId} className="rounded-xl border border-white/[0.06] bg-ink p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/token/${g.tokenId}`} className="font-medium text-white hover:text-purple-light">
                    {g.name} <span className="text-white/40">${g.ticker}</span>
                  </Link>
                  <StatusChip status={g.step === "DONE" ? "DONE" : "GRADUATING"} />
                  <span className="font-mono text-[11px] text-white/40">
                    step {g.step} · {g.attempts} attempts
                  </span>
                  <span className="flex-1" />
                  {g.step !== "DONE" && (
                    <button
                      onClick={() => retry.mutate(g.tokenId)}
                      disabled={retry.isPending && retry.variables === g.tokenId}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-purple/40 px-3 text-xs text-purple-light hover:bg-purple/10 disabled:opacity-50"
                    >
                      {retry.isPending && retry.variables === g.tokenId ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />} Retry
                    </button>
                  )}
                </div>
                {g.lastError && <p className="mt-2 break-all font-mono text-[11px] text-amber-300/90">{g.lastError}</p>}
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                  {g.tokenAddress && <ExtLink href={explorerAddr(g.tokenAddress)}>token {shortAddr(g.tokenAddress)}</ExtLink>}
                  {g.pairAddress && <ExtLink href={explorerAddr(g.pairAddress)}>pool {shortAddr(g.pairAddress)}</ExtLink>}
                  {Object.entries(g.txs).map(([k, h]) => (h ? <ExtLink key={k} href={explorerTx(h)}>{k}</ExtLink> : null))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* Tokens */}
      <Panel title="Tokens">
        <ul className="divide-y divide-white/[0.04] sm:hidden">
          {d.tokens.map((t) => (
            <li key={t.id} className={cn("flex items-center gap-3 py-2.5", t.hidden && "opacity-50")}>
              <div className="min-w-0 flex-1">
                <Link href={`/token/${t.id}`} className="block truncate text-sm text-white hover:text-purple-light">
                  {t.name} <span className="text-white/40">${t.ticker}</span>
                </Link>
                <div className="mt-1 flex items-center gap-2">
                  <StatusChip status={t.status} />
                  <span className="font-mono text-[11px] tabular-nums text-white/40">{timeAgo(t.createdAt)}</span>
                </div>
              </div>
              <button
                onClick={() => hide.mutate({ id: t.id, hidden: !t.hidden })}
                disabled={hide.isPending && hide.variables?.id === t.id}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs text-white/70 hover:text-white disabled:opacity-50"
              >
                {t.hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {t.hidden ? "Unhide" : "Hide"}
              </button>
            </li>
          ))}
        </ul>
        <div className="hidden sm:block">
          <table className="w-full text-sm">
            <thead className="text-left text-[11px] uppercase tracking-wider text-white/35">
              <tr>
                <th className="pb-2 font-normal">Token</th>
                <th className="pb-2 font-normal">Status</th>
                <th className="pb-2 font-normal">Created</th>
                <th className="pb-2 text-right font-normal">Visibility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {d.tokens.map((t) => (
                <tr key={t.id} className={cn(t.hidden && "opacity-50")}>
                  <td className="py-2.5">
                    <Link href={`/token/${t.id}`} className="text-white hover:text-purple-light">
                      {t.name} <span className="text-white/40">${t.ticker}</span>
                    </Link>
                  </td>
                  <td className="py-2.5">
                    <StatusChip status={t.status} />
                  </td>
                  <td className="py-2.5 text-xs text-white/45">{timeAgo(t.createdAt)}</td>
                  <td className="py-2.5 text-right">
                    <button
                      onClick={() => hide.mutate({ id: t.id, hidden: !t.hidden })}
                      disabled={hide.isPending && hide.variables?.id === t.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1 text-xs text-white/70 hover:text-white disabled:opacity-50"
                    >
                      {t.hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      {t.hidden ? "Unhide" : "Hide"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      {toasts}
    </div>
  );
}

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-white/50 hover:text-purple-light">
      {children} <ExternalLink className="h-3 w-3" />
    </a>
  );
}

function ReconAssets({ details, tickers }: { details?: ReconcileResult; tickers: Map<string, string> }) {
  if (!details?.assets?.length) return null;
  return (
    <ul className="mt-3 space-y-1 border-t border-white/5 pt-3">
      {!details.ledgerBalanced && <li className="text-xs text-amber-300">Ledger does not sum to zero</li>}
      {details.assets.map((a) => (
        <li key={a.asset} className="flex items-center justify-between gap-2 text-xs">
          <span className={cn(a.ok ? "text-white/60" : "text-amber-300")}>{assetLabel(a.asset, tickers)}</span>
          <span className="font-mono tabular-nums text-white/50">
            {formatUnits(big(a.liabilities), assetDecimals(a.asset), 2)}
            {a.onchain !== null && ` / ${formatUnits(big(a.onchain), assetDecimals(a.asset), 2)}`}
          </span>
        </li>
      ))}
    </ul>
  );
}

type Editable = Pick<
  RuntimeSettings,
  "tradeFeeBps" | "creatorFeeBps" | "launchFeeHype" | "manualReviewThreshold" | "userDailyWithdrawLimit" | "globalDailyWithdrawLimit" | "antiSniperWindowMinutes" | "antiSniperMaxBuyHype"
>;
const NUM_FIELDS = ["tradeFeeBps", "creatorFeeBps", "antiSniperWindowMinutes"] as const;
const AMOUNT_RE = /^\d+(\.\d{1,18})?$/;

function FeeEditor({ settings, saving, onSave }: { settings: RuntimeSettings; saving: boolean; onSave: (p: Partial<RuntimeSettings>) => void }) {
  const pick = (s: RuntimeSettings): Record<keyof Editable, string> => ({
    tradeFeeBps: String(s.tradeFeeBps),
    creatorFeeBps: String(s.creatorFeeBps),
    launchFeeHype: s.launchFeeHype,
    manualReviewThreshold: s.manualReviewThreshold,
    userDailyWithdrawLimit: s.userDailyWithdrawLimit,
    globalDailyWithdrawLimit: s.globalDailyWithdrawLimit,
    antiSniperWindowMinutes: String(s.antiSniperWindowMinutes),
    antiSniperMaxBuyHype: s.antiSniperMaxBuyHype,
  });
  const [form, setForm] = useState(() => pick(settings));
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!dirty) setForm(pick(settings));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  const errors: Partial<Record<keyof Editable, string>> = {};
  for (const k of Object.keys(form) as (keyof Editable)[]) {
    const v = form[k].trim();
    if ((NUM_FIELDS as readonly string[]).includes(k)) {
      const n = Number(v);
      const max = k === "antiSniperWindowMinutes" ? 1440 : 1000;
      if (!/^\d+$/.test(v) || n > max) errors[k] = `0–${max}`;
    } else if (!AMOUNT_RE.test(v)) errors[k] = "decimal amount";
  }
  const valid = Object.keys(errors).length === 0;

  const save = () => {
    const patch: Partial<RuntimeSettings> = {};
    const cur = pick(settings);
    for (const k of Object.keys(form) as (keyof Editable)[]) {
      if (form[k].trim() === cur[k]) continue;
      if ((NUM_FIELDS as readonly string[]).includes(k)) (patch as Record<string, unknown>)[k] = Number(form[k]);
      else (patch as Record<string, unknown>)[k] = form[k].trim();
    }
    if (Object.keys(patch).length === 0) return;
    onSave(patch);
    setDirty(false);
  };

  const f = (k: keyof Editable, label: string, hint: string) => (
    <Field label={label} hint={hint} error={errors[k]}>
      <input
        className={cn(inputCls, "font-mono tabular-nums")}
        inputMode="decimal"
        value={form[k]}
        onChange={(e) => {
          setDirty(true);
          setForm((x) => ({ ...x, [k]: e.target.value }));
        }}
      />
    </Field>
  );

  return (
    <Panel
      title="Fees & limits"
      action={
        <div className="flex gap-2">
          {dirty && (
            <button
              onClick={() => {
                setForm(pick(settings));
                setDirty(false);
              }}
              className="min-h-[36px] rounded-lg border border-white/10 px-3 text-xs text-white/60"
            >
              Reset
            </button>
          )}
          <button onClick={save} disabled={!dirty || !valid || saving} className="min-h-[36px] rounded-lg bg-purple px-3 text-xs font-medium text-white shadow-glow disabled:opacity-40">
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {f("tradeFeeBps", "Trade fee", "bps")}
        {f("creatorFeeBps", "Creator share (of trade fee)", "bps")}
        {f("launchFeeHype", "Launch fee", "HYPE")}
        {f("manualReviewThreshold", "Manual review above", "HYPE eq.")}
        {f("userDailyWithdrawLimit", "User daily limit", "HYPE eq.")}
        {f("globalDailyWithdrawLimit", "Global daily limit", "HYPE eq.")}
        {f("antiSniperWindowMinutes", "Anti-sniper window", "minutes")}
        {f("antiSniperMaxBuyHype", "Anti-sniper max buy", "HYPE")}
      </div>
    </Panel>
  );
}
