import { isTokenAsset, parseUnits, withdrawTypedData, WAD, type WithdrawBody } from "@doomarket/shared";
import { verifyTypedData, getAddress, type Hex } from "viem";
import { erc20Abi, encodeFunctionData } from "viem";
import type { User, Withdrawal } from "@prisma/client";
import { acct, big, dec, post, transfer, LedgerError } from "../ledger.js";
import { HttpError, type Ctx } from "../ctx.js";
import { getSettings } from "../settings.js";

/** HYPE-equivalent value used for limits/review (USDC converted at HYPE/USD; tokens not limited). */
async function hypeEquivalent(ctx: Ctx, asset: string, amount: bigint): Promise<bigint | null> {
  if (asset === "HYPE") return amount;
  if (asset === "USDC") {
    const px = await ctx.price.hypeUsd();
    if (!px) return null;
    return (amount * 10n ** 12n * WAD) / px; // 6 -> 18 decimals, then / price
  }
  return 0n;
}

export async function requestWithdrawal(ctx: Ctx, user: User, b: WithdrawBody) {
  const settings = await getSettings(ctx.db, ctx.env);
  if (settings.pauseWithdrawals) throw new HttpError(503, "Withdrawals are paused", "PAUSED");
  const amount = BigInt(b.amount);
  if (amount <= 0n) throw new HttpError(400, "amount must be positive");
  if (b.expiry < Math.floor(Date.now() / 1000)) throw new HttpError(400, "signature expired");
  if (BigInt(b.nonce) !== user.withdrawNonce) throw new HttpError(400, "bad nonce", "BAD_NONCE");
  if (b.asset === "USDC" && !ctx.env.USDC_ADDRESS) throw new HttpError(400, "USDC not supported");
  if (isTokenAsset(b.asset)) {
    const t = await ctx.db.token.findUnique({ where: { id: b.asset.slice(6) } });
    if (!t || t.status !== "GRADUATED") throw new HttpError(400, "Only graduated tokens can be withdrawn");
  }

  const td = withdrawTypedData(ctx.env.CHAIN_ID);
  const ok = await verifyTypedData({
    address: getAddress(user.address),
    ...td,
    message: { asset: b.asset, amount, destination: getAddress(b.destination), nonce: BigInt(b.nonce), expiry: BigInt(b.expiry) },
    signature: b.signature as Hex,
  }).catch(() => false);
  if (!ok) throw new HttpError(401, "invalid signature", "BAD_SIGNATURE");

  const eq = await hypeEquivalent(ctx, b.asset, amount);
  if (eq === null) throw new HttpError(503, "price unavailable");
  const since = new Date(Date.now() - 86_400_000);
  const active = { createdAt: { gte: since }, status: { notIn: ["FAILED", "REJECTED"] as ("FAILED" | "REJECTED")[] }, asset: { in: ["HYPE", "USDC"] } };

  const w = await ctx.db.$transaction(async (tx) => {
    // serialise per user
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
    const fresh = await tx.user.findUniqueOrThrow({ where: { id: user.id } });
    if (fresh.withdrawNonce !== BigInt(b.nonce)) throw new HttpError(400, "bad nonce", "BAD_NONCE");
    if (eq > 0n) {
      const mine = await tx.withdrawal.findMany({ where: { ...active, userId: user.id }, select: { asset: true, amount: true } });
      const all = await tx.withdrawal.findMany({ where: active, select: { asset: true, amount: true } });
      const sum = async (rows: { asset: string; amount: unknown }[]) => {
        let s = 0n;
        for (const r of rows) s += (await hypeEquivalent(ctx, r.asset, big(r.amount as never))) ?? 0n;
        return s;
      };
      if ((await sum(mine)) + eq > parseUnits(settings.userDailyWithdrawLimit)) throw new HttpError(429, "Daily withdrawal limit reached", "LIMIT");
      if ((await sum(all)) + eq > parseUnits(settings.globalDailyWithdrawLimit)) throw new HttpError(429, "Platform daily withdrawal limit reached; try later", "LIMIT");
    }
    const review = eq > parseUnits(settings.manualReviewThreshold);
    const created = await tx.withdrawal.create({
      data: { userId: user.id, asset: b.asset, amount: dec(amount), destination: b.destination.toLowerCase(), nonce: BigInt(b.nonce), status: review ? "REVIEW" : "APPROVED" },
    });
    await tx.user.update({ where: { id: user.id }, data: { withdrawNonce: { increment: 1 } } });
    try {
      await transfer(tx, "WITHDRAW_HOLD", created.id, acct.user(user.id, b.asset), acct.hold(b.asset), amount);
    } catch (e) {
      if (e instanceof LedgerError) throw new HttpError(400, "Insufficient balance", "INSUFFICIENT_BALANCE");
      throw e;
    }
    return created;
  });
  if (w.status === "APPROVED") await ctx.queue.push(w.id);
  ctx.hub.account(user.address, { type: "withdrawal", id: w.id, status: w.status });
  return w;
}

export async function approveWithdrawal(ctx: Ctx, id: string) {
  const r = await ctx.db.withdrawal.updateMany({ where: { id, status: "REVIEW" }, data: { status: "APPROVED" } });
  if (r.count === 0) throw new HttpError(409, "not awaiting review");
  await ctx.queue.push(id);
}

export async function rejectWithdrawal(ctx: Ctx, id: string, reason = "rejected by admin") {
  await ctx.db.$transaction(async (tx) => {
    const r = await tx.withdrawal.updateMany({ where: { id, status: "REVIEW" }, data: { status: "REJECTED", error: reason } });
    if (r.count === 0) throw new HttpError(409, "not awaiting review");
    const w = await tx.withdrawal.findUniqueOrThrow({ where: { id } });
    await transfer(tx, "WITHDRAW_REFUND", id, acct.hold(w.asset), acct.user(w.userId, w.asset), big(w.amount));
  });
}

/** Processes withdrawals: Redis queue for latency + periodic DB sweep for recovery. */
export class WithdrawalWorker {
  private stopped = false;
  constructor(private ctx: Ctx) {}

  async start() {
    const sweep = setInterval(() => void this.sweep().catch((e) => this.ctx.log.error({ err: e }, "withdraw sweep")), 15_000);
    while (!this.stopped) {
      const id = await this.ctx.queue.pop(5).catch(() => null);
      if (id) await this.process(id).catch((e) => this.ctx.log.error({ err: e, id }, "withdrawal failed"));
    }
    clearInterval(sweep);
  }
  stop() {
    this.stopped = true;
  }

  async sweep() {
    const rows = await this.ctx.db.withdrawal.findMany({ where: { status: { in: ["APPROVED", "BROADCAST"] }, updatedAt: { lt: new Date(Date.now() - 30_000) } }, take: 20 });
    for (const r of rows) await this.process(r.id).catch((e) => this.ctx.log.error({ err: e, id: r.id }, "withdrawal failed"));
  }

  private inflight = new Set<string>();

  async process(id: string) {
    if (this.inflight.has(id)) return;
    this.inflight.add(id);
    try {
      await this.processInner(id);
    } finally {
      this.inflight.delete(id);
    }
  }

  private async processInner(id: string) {
    const { db, env, hub } = this.ctx;
    const settings = await getSettings(db, env);
    if (settings.pauseWithdrawals) return;
    const w = await db.withdrawal.findUnique({ where: { id }, include: { user: true } });
    if (!w || !["APPROVED", "BROADCAST"].includes(w.status)) return;
    const notify = (status: string, extra: object = {}) => hub.account(w.user.address, { type: "withdrawal", id, status, ...extra });

    if (env.MODE === "paper") {
      await this.finalize(w, true, null);
      notify("CONFIRMED");
      return;
    }
    const sender = this.ctx.sender!;
    // Idempotency: if we already broadcast, check the chain before sending again.
    if (w.txHash) {
      const r = await sender.receipt(w.txHash as Hex);
      if (r) {
        await this.finalize(w, r.status === "success", r.status === "success" ? null : "reverted");
        notify(r.status === "success" ? "CONFIRMED" : "FAILED", { txHash: w.txHash });
        return;
      }
      if (w.updatedAt.getTime() > Date.now() - 10 * 60_000) return; // still pending; give it time
    }
    const amount = big(w.amount);
    let req: { to: `0x${string}`; value?: bigint; data?: Hex };
    if (w.asset === "HYPE") req = { to: w.destination as `0x${string}`, value: amount };
    else {
      const tokenAddr = w.asset === "USDC" ? env.USDC_ADDRESS : (await db.token.findUnique({ where: { id: w.asset.slice(6) } }))?.contractAddress;
      if (!tokenAddr) throw new Error("token address unknown");
      req = { to: tokenAddr as `0x${string}`, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [w.destination as `0x${string}`, amount] }) };
    }
    await db.withdrawal.update({ where: { id }, data: { attempts: { increment: 1 } } });
    try {
      const receipt = await sender.send(req, async (hash, nonce) => {
        await db.withdrawal.update({ where: { id }, data: { status: "BROADCAST", txHash: hash, txNonce: nonce } });
        notify("BROADCAST", { txHash: hash });
      });
      const ok = receipt.status === "success";
      await db.withdrawal.update({ where: { id }, data: { txHash: receipt.transactionHash } });
      await this.finalize({ ...w, txHash: receipt.transactionHash }, ok, ok ? null : "reverted");
      notify(ok ? "CONFIRMED" : "FAILED", { txHash: receipt.transactionHash });
    } catch (e) {
      const fresh = await db.withdrawal.findUniqueOrThrow({ where: { id } });
      if (!fresh.txHash) {
        // nothing broadcast -> safe to fail and refund
        await this.finalize(fresh, false, String(e).slice(0, 300));
        notify("FAILED");
      } else throw e; // broadcast but unconfirmed -> sweep will re-check
    }
  }

  private async finalize(w: Withdrawal, ok: boolean, error: string | null) {
    await this.ctx.db.$transaction(async (tx) => {
      const r = await tx.withdrawal.updateMany({ where: { id: w.id, status: { in: ["APPROVED", "BROADCAST"] } }, data: { status: ok ? "CONFIRMED" : "FAILED", error } });
      if (r.count === 0) return;
      if (ok) await transfer(tx, "WITHDRAW_SENT", w.id, acct.hold(w.asset), acct.external(w.asset), big(w.amount));
      else await transfer(tx, "WITHDRAW_REFUND", w.id, acct.hold(w.asset), acct.user(w.userId, w.asset), big(w.amount));
    });
  }
}

export { post };
