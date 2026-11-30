"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpFromLine, Briefcase, Rocket, Trophy } from "lucide-react";
import { formatUnits } from "@doomarket/shared";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useConfig, usePortfolio } from "@/lib/hooks";
import { useChannel } from "@/lib/ws";
import { fmtHype, fmtPrice, fmtTokens, timeAgo } from "@/lib/format";
import { Redacted, TokenAvatar } from "@/components/ui";
import { Empty, Field, PageTitle, Panel, Signed, Skeleton, Toggle, inputCls } from "@/components/app/bits";
import { AuthGate } from "@/components/app/AuthGate";
import { StatusChip } from "@/components/app/StatusChip";
import { useToasts } from "@/components/app/Toast";
import type { AccountEvent, MyLaunch, MyTrade } from "@/components/app/types";
import { big, cn, errMsg } from "@/components/app/util";

export default function PortfolioPage() {
  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageTitle title="Portfolio" sub="Decrypted for your eyes only. Nobody else can see your balances or positions." />
      <AuthGate>
        <PortfolioInner />
      </AuthGate>
    </div>
  );
}

function PortfolioInner() {
  const qc = useQueryClient();
  const { toast, toasts } = useToasts();
  const pf = usePortfolio();
  const cfg = useConfig();
  const launches = useQuery({ queryKey: ["my-launches"], queryFn: () => api<{ tokens: MyLaunch[] }>("/me/launches") });
  const trades = useQuery({ queryKey: ["my-trades", "all"], queryFn: () => api<{ trades: MyTrade[] }>("/me/trades") });

  useChannel<AccountEvent>("account", (e) => {
    if (!e?.type) return;
    void qc.invalidateQueries({ queryKey: ["portfolio"] });
    if (e.type === "trade") void qc.invalidateQueries({ queryKey: ["my-trades"] });
  });

  const d = pf.data;
  const holdings = d?.holdings ?? [];
  const totalValue = holdings.reduce((a, h) => a + big(h.valueHype), 0n);
  const totalPnl = holdings.reduce((a, h) => a + big(h.pnlHype), 0n);
  const hype = big(d?.balances.HYPE);
  const usdc = big(d?.balances.USDC);
  const pendingHype = big(d?.pendingWithdrawals.HYPE);

  return (
    <div className="space-y-4">
      {/* balances */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <BalanceCard label="HYPE" loading={!d} value={`${fmtHype(hype)}`} sub={pendingHype > 0n ? `${fmtHype(pendingHype)} withdrawing` : cfg.data?.mode === "paper" ? "paper balance" : "available"} />
        <BalanceCard label="USDC" loading={!d} value={formatUnits(usdc, 6, 2)} sub={cfg.data?.usdcAddress ? "available" : "not enabled"} />
        <BalanceCard label="Holdings value" loading={!d} value={`${fmtHype(totalValue)}`} sub="HYPE at curve price" />
        <BalanceCard
          label="Total PnL"
          loading={!d}
          value={`${totalPnl > 0n ? "+" : ""}${fmtHype(totalPnl)}`}
          sub="HYPE, realized + unrealized"
          tone={totalPnl > 0n ? "up" : totalPnl < 0n ? "down" : undefined}
        />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Link href="/wallet" className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-purple px-4 text-sm font-medium text-white shadow-glow">
          <ArrowDownToLine className="h-4 w-4" /> Deposit
        </Link>
        <Link href="/wallet?tab=withdraw" className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/10 px-4 text-sm text-white/80 hover:text-white">
          <ArrowUpFromLine className="h-4 w-4" /> Withdraw
        </Link>
      </div>

      {/* holdings */}
      <Panel title="Holdings">
        {!d ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : holdings.length === 0 ? (
          <Empty icon={<Briefcase className="h-6 w-6" />} title="No positions yet" body="Buy a token and it will appear here, decrypted only for you.">
            <Link href="/app" className="text-sm text-purple-light hover:underline">
              Explore tokens
            </Link>
          </Empty>
        ) : (
          <>
          {/* mobile / tablet: stacked cards */}
          <ul className="space-y-2 lg:hidden">
            {holdings.map((h) => {
              const pnl = big(h.pnlHype);
              const cost = big(h.costHype);
              const pct = cost > 0n ? Number((pnl * 10000n) / cost) / 100 : null;
              return (
                <li key={h.tokenId}>
                  <Link href={`/token/${h.tokenId}`} className="block rounded-xl border border-white/[0.06] bg-ink p-3 transition active:bg-white/[0.03]">
                    <div className="flex items-center gap-3">
                      <TokenAvatar src={h.imageUrl} ticker={h.ticker} size={36} className="shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-white">{h.name}</p>
                        <p className="flex items-center gap-1.5 font-mono text-[11px] text-white/40">
                          ${h.ticker} {h.status !== "LIVE" && <StatusChip status={h.status} />}
                        </p>
                      </div>
                      <div className="min-w-0 text-right">
                        <Redacted reveal value={`${fmtHype(h.valueHype)} HYPE`} className="block text-sm text-white" />
                        <Signed value={pnl} className="block text-[11px]">
                          {pnl > 0n ? "+" : ""}
                          {fmtHype(pnl)}
                          {pct !== null && ` (${pct > 0 ? "+" : ""}${pct.toFixed(1)}%)`}
                        </Signed>
                      </div>
                    </div>
                    <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-white/[0.04] pt-2.5 text-[11px]">
                      <div className="min-w-0">
                        <dt className="uppercase tracking-wider text-white/35">Balance</dt>
                        <dd className="truncate">
                          <Redacted reveal value={fmtTokens(h.balance)} className="text-white/80" />
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="uppercase tracking-wider text-white/35">Price</dt>
                        <dd className="truncate font-mono tabular-nums text-white/60">{fmtPrice(h.priceHype)}</dd>
                      </div>
                      <div className="min-w-0 text-right">
                        <dt className="uppercase tracking-wider text-white/35">Cost</dt>
                        <dd className="truncate font-mono tabular-nums text-white/50">{fmtHype(cost)}</dd>
                      </div>
                    </dl>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="hidden lg:block">
            <table className="w-full text-sm">
              <thead className="text-left text-[11px] uppercase tracking-wider text-white/35">
                <tr>
                  <th className="pb-2 font-normal">Token</th>
                  <th className="pb-2 text-right font-normal">Balance</th>
                  <th className="pb-2 text-right font-normal">Price</th>
                  <th className="pb-2 text-right font-normal">Value</th>
                  <th className="pb-2 text-right font-normal">Cost</th>
                  <th className="pb-2 text-right font-normal">PnL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {holdings.map((h) => {
                  const pnl = big(h.pnlHype);
                  const cost = big(h.costHype);
                  const pct = cost > 0n ? Number((pnl * 10000n) / cost) / 100 : null;
                  return (
                    <tr key={h.tokenId} className="group">
                      <td className="py-3">
                        <Link href={`/token/${h.tokenId}`} className="flex items-center gap-3">
                          <TokenAvatar src={h.imageUrl} ticker={h.ticker} size={32} />
                          <div className="min-w-0">
                            <p className="truncate text-white group-hover:text-purple-light">{h.name}</p>
                            <p className="flex items-center gap-1.5 font-mono text-[11px] text-white/40">
                              ${h.ticker} {h.status !== "LIVE" && <StatusChip status={h.status} />}
                            </p>
                          </div>
                        </Link>
                      </td>
                      <td className="py-3 text-right">
                        <Redacted reveal value={fmtTokens(h.balance)} className="text-white" />
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums text-white/60">{fmtPrice(h.priceHype)}</td>
                      <td className="py-3 text-right">
                        <Redacted reveal value={fmtHype(h.valueHype)} className="text-white" />
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums text-white/50">{fmtHype(cost)}</td>
                      <td className="py-3 text-right">
                        <Signed value={pnl}>
                          {pnl > 0n ? "+" : ""}
                          {fmtHype(pnl)}
                          {pct !== null && <span className="ml-1 text-[11px] opacity-70">({pct > 0 ? "+" : ""}{pct.toFixed(1)}%)</span>}
                        </Signed>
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

      <div className="grid gap-4 lg:grid-cols-2">
        {/* launches */}
        <Panel title="My launches" action={<Link href="/launch" className="text-xs text-purple-light hover:underline">New launch</Link>}>
          {launches.isLoading ? (
            <Skeleton className="h-24" />
          ) : !launches.data?.tokens.length ? (
            <Empty icon={<Rocket className="h-6 w-6" />} title="You haven't launched yet" body="Creators earn a share of every trade." />
          ) : (
            <ul className="divide-y divide-white/[0.04]">
              {launches.data.tokens.map((t) => (
                <li key={t.id}>
                  <Link href={t.status === "STEALTH" ? "#" : `/token/${t.id}`} className="flex min-h-[48px] items-center gap-2 py-2 text-sm sm:gap-3" onClick={(e) => t.status === "STEALTH" && e.preventDefault()}>
                    <span className="min-w-0 flex-1 truncate text-white">
                      {t.name} <span className="font-mono text-white/40">${t.ticker}</span>
                    </span>
                    <StatusChip status={t.status} />
                    <span className="shrink-0 whitespace-nowrap text-right font-mono text-[11px] tabular-nums text-white/40 sm:w-24 sm:text-xs">{t.status === "STEALTH" ? `live ${timeAgo(t.liveAt)}` : timeAgo(t.liveAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* trades */}
        <Panel title="My trades">
          {trades.isLoading ? (
            <Skeleton className="h-24" />
          ) : !trades.data?.trades.length ? (
            <p className="py-5 text-center text-sm text-white/40">No trades yet.</p>
          ) : (
            <ul className="max-h-80 space-y-1 overflow-y-auto pr-1">
              {trades.data.trades.map((t) => (
                <li key={t.id}>
                  <Link href={`/token/${t.tokenId}`} className="flex min-h-[44px] items-center gap-2 rounded-lg px-2 py-2 text-xs hover:bg-white/[0.03] sm:gap-3">
                    <span className={cn("w-9 shrink-0 font-semibold uppercase", t.side === "buy" ? "text-purple-light" : "text-white/60")}>{t.side}</span>
                    <span className="w-14 shrink-0 truncate font-mono text-white/70 sm:w-16">${t.ticker}</span>
                    <span className="flex-1 truncate text-right font-mono tabular-nums text-white/80">
                      {fmtTokens(t.tokenAmount)} · {fmtHype(t.hypeAmount)} HYPE
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-right font-mono tabular-nums text-white/35 sm:w-16">{timeAgo(t.at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <ProfileSettings toast={toast} />
      {toasts}
    </div>
  );
}

function BalanceCard({ label, value, sub, loading, tone }: { label: string; value: string; sub?: string; loading: boolean; tone?: "up" | "down" }) {
  return (
    <div className="relative min-w-0 overflow-hidden rounded-2xl border border-white/[0.06] bg-ink-800 p-3 sm:p-4">
      <p className="truncate text-[10px] uppercase tracking-[0.18em] text-white/40">{label}</p>
      <div className="mt-1 truncate text-lg sm:mt-1.5 sm:text-2xl">
        <Redacted value={value} reveal={!loading} className={cn(tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-white")} />
      </div>
      {sub && <p className="mt-0.5 text-[11px] text-white/35">{sub}</p>}
    </div>
  );
}

function ProfileSettings({ toast }: { toast: (k: "success" | "error", t: string, b?: string) => void }) {
  const { me, refresh } = useAuth();
  const qc = useQueryClient();
  const [handle, setHandle] = useState(me?.xHandle ?? "");
  useEffect(() => setHandle(me?.xHandle ?? ""), [me?.xHandle]);
  const valid = handle === "" || /^@?[A-Za-z0-9_]{1,15}$/.test(handle);

  const save = useMutation({
    mutationFn: (body: { xHandle?: string | null; leaderboardOptIn?: boolean }) => api<{ xHandle: string | null; leaderboardOptIn: boolean }>("/me", { method: "PATCH", json: body }),
    onSuccess: async () => {
      await refresh();
      void qc.invalidateQueries({ queryKey: ["leaderboard"] });
      toast("success", "Profile updated");
    },
    onError: (e) => toast("error", "Couldn't update profile", errMsg(e)),
  });

  if (!me) return null;
  const changed = (handle.replace(/^@/, "") || null) !== (me.xHandle || null);

  return (
    <Panel title="Privacy & profile">
      <div className="grid gap-5 md:grid-cols-2">
        <div className="flex items-start justify-between gap-4 rounded-xl border border-white/[0.06] bg-ink p-4">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium text-white">
              <Trophy className="h-4 w-4 text-purple-light" /> Appear on leaderboard
            </p>
            <p className="mt-0.5 text-xs text-white/45">
              Shows your handle (<span className="text-white/70">{me.xHandle ? `@${me.xHandle}` : me.handle}</span>) and 7-day volume. Never your wallet or positions.
            </p>
          </div>
          <Toggle label="Leaderboard opt-in" checked={me.leaderboardOptIn} disabled={save.isPending} onChange={(v) => save.mutate({ leaderboardOptIn: v })} />
        </div>
        <div>
          <Field label="X handle" hint="optional" error={valid ? null : "1–15 letters, numbers or _"}>
            <div className="flex gap-2">
              <input className={inputCls} autoCapitalize="none" autoCorrect="off" spellCheck={false} value={handle} onChange={(e) => setHandle(e.target.value.trim())} placeholder="@yourhandle" maxLength={16} />
              <button
                type="button"
                disabled={!valid || !changed || save.isPending}
                onClick={() => save.mutate({ xHandle: handle ? handle.replace(/^@/, "") : null })}
                className="min-h-[44px] shrink-0 rounded-xl bg-purple px-4 text-sm font-medium text-white shadow-glow disabled:bg-white/[0.06] disabled:text-white/40 disabled:shadow-none"
              >
                Save
              </button>
            </div>
          </Field>
          <p className="mt-1.5 text-[11px] text-white/35">Used only where you opt in (creator display, leaderboard). Your anonymous handle is {me.handle}.</p>
        </div>
      </div>
    </Panel>
  );
}
