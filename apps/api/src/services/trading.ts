import { CURVE_SUPPLY, RESERVE_SUPPLY, TOTAL_SUPPLY, initialCurve, parseUnits, quoteBuy, quoteSell, shouldGraduate, spotPrice, tokenAsset, marketCapHype, graduationProgressBps, type LaunchBody } from "@doomarket/shared";
import { Prisma, type Token } from "@prisma/client";
import { acct, big, dec, lockAccounts, post, LedgerError, type Tx } from "../ledger.js";
import { HttpError, type Ctx } from "../ctx.js";
import { feeConfig, getSettings } from "../settings.js";
import { curveOf, isLive, usdTarget } from "./tokens.js";

const lockToken = async (tx: Tx, id: string) => {
  const rows = await tx.$queryRaw<Token[]>`SELECT * FROM "Token" WHERE id = ${id} FOR UPDATE`;
  if (!rows[0]) throw new HttpError(404, "token not found");
  return rows[0];
};

async function holderCount(tx: Tx, tokenId: string) {
  return tx.ledgerAccount.count({ where: { kind: "USER", asset: tokenAsset(tokenId), balance: { gt: 0 } } });
}

/** Anti-sniper: per-account max buy during the first N minutes and a same-second bundle detector. */
async function antiSniper(ctx: Ctx, tx: Tx, token: Token, userId: string, hypeIn: bigint) {
  const s = await getSettings(tx, ctx.env);
  const windowMs = s.antiSniperWindowMinutes * 60_000;
  const now = Date.now();
  if (windowMs <= 0 || now - token.liveAt.getTime() > windowMs) return;
  if (token.creatorId === userId && now < token.liveAt.getTime()) return; // dev buy before stealth reveal
  const max = parseUnits(s.antiSniperMaxBuyHype);
  const prior = await tx.trade.aggregate({ where: { tokenId: token.id, userId, side: "buy" }, _sum: { hypeAmount: true } });
  if (big(prior._sum.hypeAmount) + hypeIn > max) {
    throw new HttpError(429, `Anti-sniper: max ${s.antiSniperMaxBuyHype} HYPE per wallet in the first ${s.antiSniperWindowMinutes} minutes`, "ANTI_SNIPER");
  }
  const secondStart = new Date(Math.floor(now / 1000) * 1000);
  const buyers = await tx.trade.findMany({ where: { tokenId: token.id, side: "buy", createdAt: { gte: secondStart } }, distinct: ["userId"], select: { userId: true } });
  if (buyers.length >= ctx.env.BUNDLE_MAX_BUYERS_PER_SECOND && !buyers.some((b) => b.userId === userId)) {
    throw new HttpError(429, "Bundle detected: too many wallets buying in the same second. Try again.", "BUNDLE");
  }
}

export interface TradeResult {
  side: "buy" | "sell";
  hypeAmount: bigint;
  tokenAmount: bigint;
  fee: bigint;
  refund: bigint;
  priceAfter: bigint;
  graduating: boolean;
}

export async function executeTrade(ctx: Ctx, userId: string, tokenId: string, side: "buy" | "sell", amount: bigint, minOutAmt: bigint, opts: { tx?: Tx; skipAntiSniper?: boolean } = {}): Promise<TradeResult> {
  const run = async (tx: Tx): Promise<TradeResult & { token: Token }> => {
    const settings = await getSettings(tx, ctx.env);
    if (settings.pauseTrading) throw new HttpError(503, "Trading is paused", "PAUSED");
    const token = await lockToken(tx, tokenId);
    if (token.hidden) throw new HttpError(404, "token not found");
    if (token.status !== "LIVE") throw new HttpError(409, "Curve closed: token is graduating", "CURVE_CLOSED");
    const isCreatorPrelaunch = !isLive(token) && token.creatorId === userId;
    if (!isLive(token) && !isCreatorPrelaunch) throw new HttpError(404, "token not found");
    const fees = feeConfig(settings);
    const s = curveOf(token);
    const asset = tokenAsset(tokenId);
    const creatorHype = acct.user(token.creatorId, "HYPE");
    const userHype = acct.user(userId, "HYPE");
    const userTok = acct.user(userId, asset);
    const curveHype = acct.curve(tokenId, "HYPE");
    const curveTok = acct.curve(tokenId, asset);
    const platform = acct.platform("HYPE");
    await lockAccounts(tx, [creatorHype, userHype, userTok, curveHype, curveTok, platform]);

    let res: TradeResult;
    let next;
    try {
      if (side === "buy") {
        if (!opts.skipAntiSniper) await antiSniper(ctx, tx, token, userId, amount);
        const q = quoteBuy(s, amount, fees);
        if (q.tokensOut < minOutAmt) throw new HttpError(409, "Slippage exceeded", "SLIPPAGE");
        await post(tx, "TRADE_BUY", tokenId, [
          { account: userHype, amount: -q.hypeIn },
          { account: curveHype, amount: q.netHype },
          { account: platform, amount: q.platformFee },
          { account: creatorHype, amount: q.creatorFee },
          { account: curveTok, amount: -q.tokensOut },
          { account: userTok, amount: q.tokensOut },
        ]);
        next = q.next;
        res = { side, hypeAmount: q.hypeIn, tokenAmount: q.tokensOut, fee: q.fee, refund: q.refund, priceAfter: q.priceAfter, graduating: false };
      } else {
        const q = quoteSell(s, amount, fees);
        if (q.hypeOut < minOutAmt) throw new HttpError(409, "Slippage exceeded", "SLIPPAGE");
        await post(tx, "TRADE_SELL", tokenId, [
          { account: userTok, amount: -q.tokensIn },
          { account: curveTok, amount: q.tokensIn },
          { account: curveHype, amount: -q.grossHype },
          { account: userHype, amount: q.hypeOut },
          { account: platform, amount: q.platformFee },
          { account: creatorHype, amount: q.creatorFee },
        ]);
        next = q.next;
        res = { side, hypeAmount: q.hypeOut, tokenAmount: q.tokensIn, fee: q.fee, refund: 0n, priceAfter: q.priceAfter, graduating: false };
      }
    } catch (e) {
      if (e instanceof LedgerError) throw new HttpError(400, "Insufficient balance", "INSUFFICIENT_BALANCE");
      if (e instanceof Error && /amount must be positive|curve complete/.test(e.message)) throw new HttpError(400, e.message);
      throw e;
    }

    const hypeUsd = await ctx.price.hypeUsd();
    const grad = shouldGraduate(next, hypeUsd, usdTarget(ctx.env.GRADUATION_MCAP_USD));
    await tx.trade.create({
      data: { tokenId, userId, side, hypeAmount: dec(res.hypeAmount), tokenAmount: dec(res.tokenAmount), fee: dec(res.fee), priceAfter: dec(res.priceAfter) },
    });
    const updated = await tx.token.update({
      where: { id: tokenId },
      data: {
        virtualHype: dec(next.virtualHype),
        virtualToken: dec(next.virtualToken),
        realHype: dec(next.realHype),
        tokensRemaining: dec(next.tokensRemaining),
        volumeHype: { increment: dec(side === "buy" ? res.hypeAmount : res.hypeAmount + res.fee) },
        holderCount: await holderCount(tx, tokenId),
        ...(grad ? { status: "GRADUATING" as const } : {}),
      },
    });
    if (grad) {
      await tx.graduation.create({ data: { tokenId, hypeAmount: dec(next.realHype), unsoldTokens: dec(next.tokensRemaining) } });
    }
    return { ...res, graduating: grad, token: updated };
  };

  const out = opts.tx ? await run(opts.tx) : await ctx.db.$transaction(run, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 15_000 });
  await broadcastTick(ctx, out.token);
  if (isLive(out.token)) ctx.hub.publish("feed", { tokenId, ticker: out.token.ticker, side, at: new Date().toISOString() });
  const user = await ctx.db.user.findUnique({ where: { id: userId }, select: { address: true } });
  if (user) ctx.hub.account(user.address, { type: "trade", tokenId, side, hypeAmount: out.hypeAmount.toString(), tokenAmount: out.tokenAmount.toString() });
  if (out.graduating) ctx.kickGraduation?.(tokenId);
  const { token: _t, ...result } = out;
  return result;
}

const pendingTicks = new Map<string, NodeJS.Timeout>();

/**
 * Public price tick. Deliberately carries NO volume (diffing per-trade volume would reveal
 * exact trade sizes) and is coalesced per token to at most one tick per TICK_MS.
 */
export async function broadcastTick(ctx: Ctx, t: Token, opts: { immediate?: boolean } = {}) {
  if (!isLive(t) || t.hidden) return;
  const publish = async () => {
    pendingTicks.delete(t.id);
    const fresh = await ctx.db.token.findUnique({ where: { id: t.id } }).catch(() => null);
    if (!fresh || fresh.hidden) return;
    const s = curveOf(fresh);
    const hypeUsd = await ctx.price.hypeUsd();
    ctx.hub.publish("prices", {
      id: fresh.id,
      priceHype: spotPrice(s).toString(),
      mcapHype: marketCapHype(s).toString(),
      progressBps: fresh.status === "LIVE" ? Number(graduationProgressBps(s, hypeUsd, usdTarget(ctx.env.GRADUATION_MCAP_USD))) : 10_000,
      holderCount: fresh.holderCount,
      status: fresh.status,
    });
  };
  if (opts.immediate) return publish();
  if (pendingTicks.has(t.id)) return;
  pendingTicks.set(t.id, setTimeout(() => void publish().catch(() => undefined), TICK_MS));
}
export const TICK_MS = 1500;

export async function launchToken(ctx: Ctx, userId: string, body: LaunchBody) {
  const settings = await getSettings(ctx.db, ctx.env);
  if (settings.pauseLaunches) throw new HttpError(503, "Launches are paused", "PAUSED");
  const launchFee = parseUnits(settings.launchFeeHype);
  const devBuy = body.devBuyHype ? parseUnits(body.devBuyHype) : 0n;
  if (body.stealthAt && body.stealthAt.getTime() > Date.now() + 7 * 86_400_000) throw new HttpError(400, "Stealth launch must be within 7 days");
  const s0 = initialCurve();

  const token = await ctx.db.$transaction(
    async (tx) => {
      const t = await tx.token.create({
        data: {
          name: body.name,
          ticker: body.ticker.toUpperCase(),
          description: body.description,
          imageUrl: body.imageUrl,
          socials: body.socials,
          creatorId: userId,
          showCreatorX: body.showCreatorX,
          liveAt: body.stealthAt && body.stealthAt.getTime() > Date.now() ? body.stealthAt : new Date(),
          virtualHype: dec(s0.virtualHype),
          virtualToken: dec(s0.virtualToken),
          tokensRemaining: dec(s0.tokensRemaining),
        },
      });
      try {
        await post(tx, "LAUNCH_FEE", t.id, [
          { account: acct.user(userId, "HYPE"), amount: -launchFee },
          { account: acct.platform("HYPE"), amount: launchFee },
        ]);
      } catch (e) {
        if (e instanceof LedgerError) throw new HttpError(400, `Insufficient balance for the ${settings.launchFeeHype} HYPE launch fee`, "INSUFFICIENT_BALANCE");
        throw e;
      }
      const asset = tokenAsset(t.id);
      await post(tx, "MINT", t.id, [
        { account: acct.mint(t.id), amount: -TOTAL_SUPPLY },
        { account: acct.curve(t.id, asset), amount: CURVE_SUPPLY },
        { account: acct.reserve(t.id), amount: RESERVE_SUPPLY },
      ]);
      if (devBuy > 0n) await executeTrade(ctx, userId, t.id, "buy", devBuy, 0n, { tx, skipAntiSniper: true });
      return tx.token.findUniqueOrThrow({ where: { id: t.id } });
    },
    { timeout: 20_000 },
  );
  await broadcastTick(ctx, token);
  return token;
}
