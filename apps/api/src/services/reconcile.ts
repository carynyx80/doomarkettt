import { erc20Abi } from "viem";
import { ledgerTotals, liabilities } from "../ledger.js";
import type { Ctx } from "../ctx.js";
import { getSettings, updateSettings } from "../settings.js";

export interface ReconcileResult {
  ok: boolean;
  at: string;
  mode: string;
  ledgerBalanced: boolean;
  assets: { asset: string; liabilities: string; onchain: string | null; ok: boolean }[];
}

/**
 * Checks (1) every asset's ledger sums to zero (double-entry integrity) and, in live mode,
 * (2) internal liabilities <= the company wallet's on-chain balance for HYPE, USDC and every
 * graduated token. On failure it alerts and auto-pauses withdrawals.
 */
export async function reconcile(ctx: Ctx): Promise<ReconcileResult> {
  const totals = await ledgerTotals(ctx.db);
  const ledgerBalanced = totals.every((t) => t.total === 0n);
  const assets: ReconcileResult["assets"] = [];
  const live = ctx.env.MODE === "live" && ctx.chain;

  const check = async (asset: string, onchain: () => Promise<bigint>) => {
    const l = await liabilities(ctx.db, asset);
    if (!live) return assets.push({ asset, liabilities: l.toString(), onchain: null, ok: true });
    const b = await onchain();
    assets.push({ asset, liabilities: l.toString(), onchain: b.toString(), ok: l <= b });
  };
  const company = ctx.chain?.company;
  await check("HYPE", () => ctx.chain!.publicClient.getBalance({ address: company! }));
  if (ctx.env.USDC_ADDRESS)
    await check("USDC", () => ctx.chain!.publicClient.readContract({ address: ctx.env.USDC_ADDRESS as `0x${string}`, abi: erc20Abi, functionName: "balanceOf", args: [company!] }));
  const graduated = await ctx.db.token.findMany({ where: { status: "GRADUATED", contractAddress: { not: null } }, select: { id: true, contractAddress: true } });
  for (const t of graduated)
    await check(`TOKEN:${t.id}`, () => ctx.chain!.publicClient.readContract({ address: t.contractAddress as `0x${string}`, abi: erc20Abi, functionName: "balanceOf", args: [company!] }));

  const ok = ledgerBalanced && assets.every((a) => a.ok);
  const result: ReconcileResult = { ok, at: new Date().toISOString(), mode: ctx.env.MODE, ledgerBalanced, assets };
  const s = await getSettings(ctx.db, ctx.env);
  if (!ok) {
    ctx.log.error({ result }, "RECONCILIATION FAILED: withdrawals auto-paused");
    await updateSettings(ctx.db, ctx.env, { pauseWithdrawals: true, reconciliationPaused: true, lastReconciliation: { at: result.at, ok, details: result } });
  } else {
    await updateSettings(ctx.db, ctx.env, { lastReconciliation: { at: result.at, ok, details: result }, ...(s.reconciliationPaused ? { reconciliationPaused: false } : {}) });
  }
  return result;
}
