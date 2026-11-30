import type { PrismaClient } from "@prisma/client";
import type { Logger } from "pino";
import type { Env } from "./env.js";

/**
 * Paper balances must never become real-money claims. In live mode, refuse to start while the
 * ledger contains paper-faucet money. With WIPE_PAPER_DATA_ON_BOOT=true it wipes the database
 * first, but ONLY if no real deposit or withdrawal has ever been recorded.
 */
export async function liveModeGuard(db: PrismaClient, env: Env, log: Logger) {
  if (env.MODE !== "live") return;
  const paper = await db.ledgerAccount.count({ where: { kind: "FAUCET" } });
  if (paper === 0) return;
  const real = (await db.deposit.count()) + (await db.withdrawal.count({ where: { txHash: { not: null } } }));
  if (process.env.WIPE_PAPER_DATA_ON_BOOT === "true" && real === 0) {
    const tables = ["Posting", "JournalEntry", "LedgerAccount", "Trade", "Graduation", "Withdrawal", "Deposit", "Token", "User", "AuthNonce", "ProcessedBlock", "ChainCursor", "Setting"];
    await db.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t}"`).join(",")} RESTART IDENTITY CASCADE`);
    log.warn("live mode: wiped paper-mode data before going live. Remove WIPE_PAPER_DATA_ON_BOOT now.");
    return;
  }
  throw new Error(
    real === 0
      ? "MODE=live but the database still holds paper-mode balances. Set WIPE_PAPER_DATA_ON_BOOT=true for one boot to wipe them."
      : "MODE=live but the database mixes paper balances with real deposits/withdrawals. Refusing to start; resolve manually.",
  );
}
