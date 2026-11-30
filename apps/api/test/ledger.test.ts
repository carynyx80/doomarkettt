import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { acct, ledgerTotals, post, transfer, balanceOf, LedgerError } from "../src/ledger.js";
import { prisma, resetDb, testEnv, makeApp } from "./helpers.js";
import { reconcile } from "../src/services/reconcile.js";
import { getSettings } from "../src/settings.js";

describe("double-entry ledger", () => {
  beforeEach(resetDb);
  afterAll(() => prisma.$disconnect());

  it("posts balanced entries and keeps every asset summing to zero", async () => {
    await prisma.$transaction(async (tx) => {
      await transfer(tx, "T", null, acct.external("HYPE"), acct.user("u1", "HYPE"), 100n);
      await transfer(tx, "T", null, acct.user("u1", "HYPE"), acct.platform("HYPE"), 40n);
    });
    expect(await balanceOf(prisma, acct.user("u1", "HYPE").id)).toBe(60n);
    expect((await ledgerTotals(prisma)).every((t) => t.total === 0n)).toBe(true);
  });

  it("rejects unbalanced entries", async () => {
    await expect(prisma.$transaction((tx) => post(tx, "BAD", null, [{ account: acct.user("u1", "HYPE"), amount: 5n }]))).rejects.toThrow(/unbalanced/);
  });

  it("never lets a user balance go negative (rolls back the whole entry)", async () => {
    await expect(prisma.$transaction((tx) => transfer(tx, "T", null, acct.user("u2", "HYPE"), acct.platform("HYPE"), 1n))).rejects.toBeInstanceOf(LedgerError);
    expect(await balanceOf(prisma, acct.platform("HYPE").id)).toBe(0n);
  });

  it("reconciliation fails and auto-pauses withdrawals when liabilities exceed on-chain balance", async () => {
    const env = testEnv({ MODE: "paper" });
    const fakeChain = { company: "0x0000000000000000000000000000000000000001", publicClient: { getBalance: async () => 50n } } as never;
    const { app, ctx } = await makeApp(env);
    ctx.env = { ...env, MODE: "live" };
    ctx.chain = fakeChain;
    await prisma.$transaction((tx) => transfer(tx, "DEPOSIT", null, acct.external("HYPE"), acct.user("u3", "HYPE"), 100n));
    const bad = await reconcile(ctx);
    expect(bad.ok).toBe(false);
    expect((await getSettings(prisma, env)).pauseWithdrawals).toBe(true);
    (fakeChain as { publicClient: { getBalance: () => Promise<bigint> } }).publicClient.getBalance = async () => 150n;
    const good = await reconcile(ctx);
    expect(good.ok).toBe(true);
    await app.close();
  });
});
