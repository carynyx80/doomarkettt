import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { PublicStats, FeedItem } from "@doomarket/shared";
import { quoteBuy, quoteSell, quoteQuery } from "@doomarket/shared";
import { big } from "../ledger.js";
import { HttpError, type Ctx } from "../ctx.js";
import { candles, curveOf, publicWhere, toPublic, usdTarget, volume24h } from "../services/tokens.js";
import { feeConfig, getSettings } from "../settings.js";
import { creatorLabel } from "../services/users.js";

const listQuery = z.object({
  tab: z.enum(["trending", "new", "graduating", "graduated"]).default("trending"),
  q: z.string().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(48),
});

export function publicRoutes(app: FastifyInstance, ctx: Ctx) {
  const target = () => usdTarget(ctx.env.GRADUATION_MCAP_USD);

  app.get("/health", async () => ({ ok: true, mode: ctx.env.MODE }));

  app.get("/config", async () => {
    const s = await getSettings(ctx.db, ctx.env);
    return {
      mode: ctx.env.MODE,
      chainId: ctx.env.CHAIN_ID,
      companyWallet: ctx.env.COMPANY_WALLET_ADDRESS,
      usdcAddress: ctx.env.USDC_ADDRESS ?? null,
      launchFeeHype: s.launchFeeHype,
      tradeFeeBps: s.tradeFeeBps,
      creatorFeeBps: s.creatorFeeBps,
      graduationMcapUsd: ctx.env.GRADUATION_MCAP_USD,
      depositConfirmations: ctx.env.DEPOSIT_CONFIRMATIONS,
      antiSniperWindowMinutes: s.antiSniperWindowMinutes,
      antiSniperMaxBuyHype: s.antiSniperMaxBuyHype,
      paused: { launches: s.pauseLaunches, trading: s.pauseTrading, withdrawals: s.pauseWithdrawals },
    };
  });

  app.get("/tokens", async (req) => {
    const q = listQuery.parse(req.query);
    const where = { ...publicWhere() } as Record<string, unknown>;
    if (q.tab === "graduated") where.status = "GRADUATED";
    else if (q.tab === "graduating") where.status = { in: ["LIVE", "GRADUATING"] };
    else where.status = { in: ["LIVE", "GRADUATING"] };
    if (q.q) where.OR = [{ name: { contains: q.q, mode: "insensitive" } }, { ticker: { contains: q.q, mode: "insensitive" } }];
    const orderBy =
      q.tab === "new" ? { liveAt: "desc" as const } : q.tab === "graduating" ? { tokensRemaining: "asc" as const } : q.tab === "graduated" ? { graduatedAt: "desc" as const } : { volumeHype: "desc" as const };
    const rows = await ctx.db.token.findMany({ where, orderBy, take: q.tab === "trending" ? 200 : q.limit, include: { creator: true } });
    const vols = await volume24h(ctx.db, rows.map((r) => r.id));
    const hypeUsd = await ctx.price.hypeUsd();
    let list = await Promise.all(rows.map((r) => toPublic(ctx.db, r, hypeUsd, target(), vols.get(r.id) ?? 0n)));
    if (q.tab === "trending") list = list.sort((a, b) => (BigInt(b.volume24hHype) > BigInt(a.volume24hHype) ? 1 : BigInt(b.volume24hHype) < BigInt(a.volume24hHype) ? -1 : 0)).slice(0, q.limit);
    if (q.tab === "graduating") list = list.sort((a, b) => b.progressBps - a.progressBps);
    return { tokens: list, hypeUsd: hypeUsd?.toString() ?? null };
  });

  app.get("/tokens/:id", async (req) => {
    const { id } = z.object({ id: z.string().min(1).max(40) }).parse(req.params);
    const t = await ctx.db.token.findFirst({ where: { id, ...publicWhere() }, include: { creator: true } });
    if (!t) throw new HttpError(404, "token not found");
    return toPublic(ctx.db, t, await ctx.price.hypeUsd(), target());
  });

  app.get("/tokens/:id/candles", async (req) => {
    const { id } = z.object({ id: z.string().min(1).max(40) }).parse(req.params);
    const { interval } = z.object({ interval: z.coerce.number().int().refine((v) => [60, 300, 900, 3600, 14400].includes(v)).default(60) }).parse(req.query);
    const t = await ctx.db.token.findFirst({ where: { id, ...publicWhere() }, select: { id: true } });
    if (!t) throw new HttpError(404, "token not found");
    return { candles: await candles(ctx.db, id, interval) };
  });

  app.get("/tokens/:id/quote", async (req) => {
    const { id } = z.object({ id: z.string().min(1).max(40) }).parse(req.params);
    const q = quoteQuery.parse(req.query);
    const t = await ctx.db.token.findFirst({ where: { id, hidden: false } });
    if (!t) throw new HttpError(404, "token not found");
    const fees = feeConfig(await getSettings(ctx.db, ctx.env));
    try {
      if (q.side === "buy") {
        const r = quoteBuy(curveOf(t), BigInt(q.amount), fees);
        return { out: r.tokensOut.toString(), fee: r.fee.toString(), spent: r.hypeIn.toString(), refund: r.refund.toString(), priceAfter: r.priceAfter.toString() };
      }
      const r = quoteSell(curveOf(t), BigInt(q.amount), fees);
      return { out: r.hypeOut.toString(), fee: r.fee.toString(), spent: r.tokensIn.toString(), refund: "0", priceAfter: r.priceAfter.toString() };
    } catch (e) {
      throw new HttpError(400, (e as Error).message);
    }
  });

  /** Anonymous feed: token, side, time. No wallet, no size. */
  app.get("/feed", async (req) => {
    const { tokenId, limit } = z.object({ tokenId: z.string().max(40).optional(), limit: z.coerce.number().int().min(1).max(100).default(40) }).parse(req.query);
    const rows = await ctx.db.trade.findMany({
      where: { token: publicWhere(), ...(tokenId ? { tokenId } : {}) },
      orderBy: { createdAt: "desc" },
      take: limit,
      select: { tokenId: true, side: true, createdAt: true, token: { select: { ticker: true } } },
    });
    const feed: FeedItem[] = rows.map((r) => ({ tokenId: r.tokenId, ticker: r.token.ticker, side: r.side as "buy" | "sell", at: r.createdAt.toISOString() }));
    return { feed };
  });

  app.get("/stats", async (): Promise<PublicStats> => {
    const since = new Date(Date.now() - 86_400_000);
    const [launched, graduated, vol] = await Promise.all([
      ctx.db.token.count({ where: publicWhere() }),
      ctx.db.token.count({ where: { ...publicWhere(), status: "GRADUATED" } }),
      ctx.db.trade.aggregate({ where: { createdAt: { gte: since } }, _sum: { hypeAmount: true } }),
    ]);
    const px = await ctx.price.hypeUsd();
    return { tokensLaunched: launched, graduated, volume24hHype: big(vol._sum.hypeAmount).toString(), hypeUsd: px?.toString() ?? null, mode: ctx.env.MODE };
  });

  /** Opt-in only, anonymous handles. */
  app.get("/leaderboard", async () => {
    const since = new Date(Date.now() - 7 * 86_400_000);
    const traders = await ctx.db.trade.groupBy({ by: ["userId"], where: { createdAt: { gte: since }, user: { leaderboardOptIn: true } }, _sum: { hypeAmount: true }, _count: true, orderBy: { _sum: { hypeAmount: "desc" } }, take: 25 });
    const users = await ctx.db.user.findMany({ where: { id: { in: traders.map((t) => t.userId) } } });
    const byId = new Map(users.map((u) => [u.id, u]));
    const creatorsRaw = await ctx.db.token.groupBy({ by: ["creatorId"], where: { ...publicWhere(), creator: { leaderboardOptIn: true } }, _sum: { volumeHype: true }, _count: true, orderBy: { _sum: { volumeHype: "desc" } }, take: 25 });
    const cUsers = await ctx.db.user.findMany({ where: { id: { in: creatorsRaw.map((c) => c.creatorId) } } });
    const cById = new Map(cUsers.map((u) => [u.id, u]));
    return {
      traders: traders.map((t, i) => ({ rank: i + 1, handle: creatorLabel(byId.get(t.userId)!, true), volumeHype: big(t._sum.hypeAmount).toString(), trades: t._count })),
      creators: creatorsRaw.map((c, i) => ({ rank: i + 1, handle: creatorLabel(cById.get(c.creatorId)!, true), volumeHype: big(c._sum.volumeHype).toString(), launches: c._count })),
    };
  });
}
