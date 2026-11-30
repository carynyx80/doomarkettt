import { parseUnits } from "@doomarket/shared";
import type { Db } from "./ledger.js";
import type { Env } from "./env.js";

/** Runtime-tunable settings (admin panel). Defaults come from env. */
export interface RuntimeSettings {
  pauseLaunches: boolean;
  pauseTrading: boolean;
  pauseWithdrawals: boolean;
  tradeFeeBps: number;
  creatorFeeBps: number;
  launchFeeHype: string;
  manualReviewThreshold: string;
  userDailyWithdrawLimit: string;
  globalDailyWithdrawLimit: string;
  antiSniperWindowMinutes: number;
  antiSniperMaxBuyHype: string;
  /** set by reconciliation when liabilities exceed on-chain balance */
  reconciliationPaused?: boolean;
  lastReconciliation?: { at: string; ok: boolean; details: unknown };
}

export function defaults(env: Env): RuntimeSettings {
  return {
    pauseLaunches: false,
    pauseTrading: false,
    pauseWithdrawals: false,
    tradeFeeBps: env.TRADE_FEE_BPS,
    creatorFeeBps: env.CREATOR_FEE_BPS,
    launchFeeHype: env.LAUNCH_FEE_HYPE,
    manualReviewThreshold: env.MANUAL_REVIEW_THRESHOLD,
    userDailyWithdrawLimit: env.USER_DAILY_WITHDRAW_LIMIT,
    globalDailyWithdrawLimit: env.GLOBAL_DAILY_WITHDRAW_LIMIT,
    antiSniperWindowMinutes: env.ANTISNIPER_WINDOW_MINUTES,
    antiSniperMaxBuyHype: env.ANTISNIPER_MAX_BUY_HYPE,
  };
}

export async function getSettings(db: Db, env: Env): Promise<RuntimeSettings> {
  const row = await db.setting.findUnique({ where: { key: "runtime" } });
  return { ...defaults(env), ...((row?.value as Partial<RuntimeSettings>) ?? {}) };
}

export async function updateSettings(db: Db, env: Env, patch: Partial<RuntimeSettings>) {
  const current = await getSettings(db, env);
  const next = { ...current, ...patch };
  if (next.creatorFeeBps > next.tradeFeeBps) throw new Error("creatorFeeBps must be <= tradeFeeBps");
  for (const k of ["launchFeeHype", "manualReviewThreshold", "userDailyWithdrawLimit", "globalDailyWithdrawLimit", "antiSniperMaxBuyHype"] as const)
    parseUnits(next[k]);
  await db.setting.upsert({ where: { key: "runtime" }, create: { key: "runtime", value: next as object }, update: { value: next as object } });
  return next;
}

export const feeConfig = (s: RuntimeSettings) => ({ tradeFeeBps: BigInt(s.tradeFeeBps), creatorFeeBps: BigInt(s.creatorFeeBps) });
