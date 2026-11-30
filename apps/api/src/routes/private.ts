import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { launchBody, profileBody, tradeBody, withdrawBody, spotPrice, tokenAsset, isTokenAsset, WAD } from "@doomarket/shared";
import { big } from "../ledger.js";
import { HttpError, type Ctx } from "../ctx.js";
import { requireUser } from "../auth.js";
import { executeTrade, launchToken } from "../services/trading.js";
import { requestWithdrawal } from "../services/withdrawals.js";
import { curveOf, isLive } from "../services/tokens.js";
import { creatorLabel } from "../services/users.js";

/** Every route here returns ONLY the caller's own data (req.account). */
export function privateRoutes(app: FastifyInstance, ctx: Ctx) {
  const auth = { preHandler: requireUser(ctx) };

  app.get("/me", auth, async (req) => {
    const u = req.account!;
    return {
      address: u.address,
      handle: creatorLabel(u, false),
      xHandle: u.xHandle,
      leaderboardOptIn: u.leaderboardOptIn,
      isAdmin: ctx.env.adminWallets.has(u.address),
      withdrawNonce: u.withdrawNonce.toString(),
      mode: ctx.env.MODE,
    };
  });

  app.patch("/me", auth, async (req) => {
    const b = profileBody.parse(req.body);
    const u = await ctx.db.user.update({
      where: { id: req.account!.id },
      data: { ...(b.xHandle !== undefined ? { xHandle: b.xHandle ? b.xHandle.replace(/^@/, "") : null } : {}), ...(b.leaderboardOptIn !== undefined ? { leaderboardOptIn: b.leaderboardOptIn } : {}) },
    });
    return { xHandle: u.xHandle, leaderboardOptIn: u.leaderboardOptIn };
  });

  /** Balances, holdings with PnL. */
  app.get("/portfolio", auth, async (req) => {
    const u = req.account!;
    const accounts = await ctx.db.ledgerAccount.findMany({ where: { userId: u.id, kind: "USER" } });
    const tokenIds = accounts.filter((a) => isTokenAsset(a.asset)).map((a) => a.asset.slice(6));
    const tokens = await ctx.db.token.findMany({ where: { id: { in: tokenIds } } });
    const trades = await ctx.db.trade.groupBy({ by: ["tokenId", "side"], where: { userId: u.id }, _sum: { hypeAmount: true } });
    const flows = new Map<string, { bought: bigint; sold: bigint }>();
    for (const t of trades) {
      const f = flows.get(t.tokenId) ?? { bought: 0n, sold: 0n };
      if (t.side === "buy") f.bought += big(t._sum.hypeAmount);
      else f.sold += big(t._sum.hypeAmount);
      flows.set(t.tokenId, f);
    }
    const holdings = tokens
      .map((t) => {
        const bal = big(accounts.find((a) => a.asset === tokenAsset(t.id))?.balance);
        const price = spotPrice(curveOf(t));
        const value = (bal * price) / WAD;
        const f = flows.get(t.id) ?? { bought: 0n, sold: 0n };
        return {
          tokenId: t.id,
          name: t.name,
          ticker: t.ticker,
          imageUrl: t.imageUrl,
          status: isLive(t) ? t.status : "STEALTH",
          balance: bal.toString(),
          priceHype: price.toString(),
          valueHype: value.toString(),
          costHype: f.bought.toString(),
          proceedsHype: f.sold.toString(),
          pnlHype: (value + f.sold - f.bought).toString(),
          contractAddress: t.contractAddress,
        };
      })
      .filter((h) => BigInt(h.balance) > 0n || BigInt(h.costHype) > 0n);
    const bal = (asset: string) => big(accounts.find((a) => a.asset === asset)?.balance).toString();
    const pending = await ctx.db.withdrawal.groupBy({ by: ["asset"], where: { userId: u.id, status: { in: ["PENDING", "REVIEW", "APPROVED", "BROADCAST"] } }, _sum: { amount: true } });
    return {
      balances: { HYPE: bal("HYPE"), USDC: bal("USDC") },
      pendingWithdrawals: Object.fromEntries(pending.map((p) => [p.asset, big(p._sum.amount).toString()])),
      holdings,
    };
  });

  app.get("/me/trades", auth, async (req) => {
    const { tokenId } = z.object({ tokenId: z.string().max(40).optional() }).parse(req.query);
    const rows = await ctx.db.trade.findMany({ where: { userId: req.account!.id, ...(tokenId ? { tokenId } : {}) }, orderBy: { createdAt: "desc" }, take: 100, include: { token: { select: { ticker: true } } } });
    return {
      trades: rows.map((r) => ({ id: r.id, tokenId: r.tokenId, ticker: r.token.ticker, side: r.side, hypeAmount: big(r.hypeAmount).toString(), tokenAmount: big(r.tokenAmount).toString(), fee: big(r.fee).toString(), at: r.createdAt.toISOString() })),
    };
  });

  app.get("/me/launches", auth, async (req) => {
    const rows = await ctx.db.token.findMany({ where: { creatorId: req.account!.id }, orderBy: { createdAt: "desc" } });
    return { tokens: rows.map((t) => ({ id: t.id, name: t.name, ticker: t.ticker, status: isLive(t) ? t.status : "STEALTH", liveAt: t.liveAt.toISOString() })) };
  });

  /** Creator can preview their own stealth token. */
  app.get("/me/tokens/:id", auth, async (req) => {
    const { id } = z.object({ id: z.string().max(40) }).parse(req.params);
    const t = await ctx.db.token.findFirst({ where: { id, creatorId: req.account!.id } });
    if (!t) throw new HttpError(404, "token not found");
    return { id: t.id, name: t.name, ticker: t.ticker, status: isLive(t) ? t.status : "STEALTH", liveAt: t.liveAt.toISOString(), priceHype: spotPrice(curveOf(t)).toString() };
  });

  app.get("/me/deposits", auth, async (req) => {
    const rows = await ctx.db.deposit.findMany({ where: { userId: req.account!.id }, orderBy: { createdAt: "desc" }, take: 50 });
    return { deposits: rows.map((d) => ({ txHash: d.txHash, asset: d.asset, amount: big(d.amount).toString(), status: d.status, blockNumber: d.blockNumber.toString(), at: d.createdAt.toISOString() })) };
  });

  app.get("/me/withdrawals", auth, async (req) => {
    const rows = await ctx.db.withdrawal.findMany({ where: { userId: req.account!.id }, orderBy: { createdAt: "desc" }, take: 50 });
    return {
      withdrawals: rows.map((w) => ({ id: w.id, asset: w.asset, amount: big(w.amount).toString(), destination: w.destination, status: w.status, txHash: w.txHash, error: w.error, at: w.createdAt.toISOString() })),
    };
  });

  app.post("/launches", { ...auth, config: { rateLimit: { max: 5, timeWindow: "1 minute" } } }, async (req) => {
    const body = launchBody.parse(req.body);
    const t = await launchToken(ctx, req.account!.id, body);
    return { id: t.id, status: isLive(t) ? t.status : "STEALTH", liveAt: t.liveAt.toISOString() };
  });

  app.post("/tokens/:id/trade", { ...auth, config: { rateLimit: { max: 30, timeWindow: "1 minute", keyGenerator: (r) => r.cookies?.doomarket_session ?? r.ip } } }, async (req) => {
    const { id } = z.object({ id: z.string().max(40) }).parse(req.params);
    const b = tradeBody.parse(req.body);
    const r = await executeTrade(ctx, req.account!.id, id, b.side, BigInt(b.amount), BigInt(b.minOut));
    return { side: r.side, hypeAmount: r.hypeAmount.toString(), tokenAmount: r.tokenAmount.toString(), fee: r.fee.toString(), refund: r.refund.toString(), priceAfter: r.priceAfter.toString(), graduating: r.graduating };
  });

  app.post("/withdrawals", { ...auth, config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (req) => {
    const b = withdrawBody.parse(req.body);
    const w = await requestWithdrawal(ctx, req.account!, b);
    return { id: w.id, status: w.status };
  });
}
