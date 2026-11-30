import { graduationProgressBps, marketCapHype, marketCapUsd, spotPrice, BPS, CURVE_CONFIG, WAD, type CurveState, type PublicToken, type Candle } from "@doomarket/shared";
import type { Prisma, Token, User } from "@prisma/client";
import { big, type Db } from "../ledger.js";
import { creatorLabel } from "./users.js";

export const curveOf = (t: Pick<Token, "virtualHype" | "virtualToken" | "realHype" | "tokensRemaining">): CurveState => ({
  virtualHype: big(t.virtualHype),
  virtualToken: big(t.virtualToken),
  realHype: big(t.realHype),
  tokensRemaining: big(t.tokensRemaining),
});

export const isLive = (t: Pick<Token, "liveAt">) => t.liveAt.getTime() <= Date.now();

/** Tokens visible to the public: not hidden and past their stealth time. */
export const publicWhere = (): Prisma.TokenWhereInput => ({ hidden: false, liveAt: { lte: new Date() } });

export async function volume24h(db: Db, tokenIds: string[]) {
  if (tokenIds.length === 0) return new Map<string, bigint>();
  const since = new Date(Date.now() - 86_400_000);
  const rows = await db.trade.groupBy({ by: ["tokenId"], where: { tokenId: { in: tokenIds }, createdAt: { gte: since } }, _sum: { hypeAmount: true } });
  return new Map(rows.map((r) => [r.tokenId, big(r._sum.hypeAmount)]));
}

async function price24hAgo(db: Db, tokenId: string): Promise<bigint> {
  const since = new Date(Date.now() - 86_400_000);
  const t = await db.trade.findFirst({ where: { tokenId, createdAt: { lt: since } }, orderBy: { createdAt: "desc" }, select: { priceAfter: true } });
  return t ? big(t.priceAfter) : spotPrice({ virtualHype: CURVE_CONFIG.virtualHype0, virtualToken: CURVE_CONFIG.virtualToken0 });
}

/** The ONLY shape tokens leave the API in. No wallets, sizes or balances. */
export async function toPublic(db: Db, t: Token & { creator: User }, hypeUsd: bigint | null, targetUsd: bigint, vol24?: bigint): Promise<PublicToken> {
  const s = curveOf(t);
  const price = spotPrice(s);
  const p0 = await price24hAgo(db, t.id);
  const change = p0 > 0n ? Number(((price - p0) * BPS) / p0) : 0;
  return {
    id: t.id,
    name: t.name,
    ticker: t.ticker,
    description: t.description,
    imageUrl: t.imageUrl,
    socials: (t.socials ?? {}) as PublicToken["socials"],
    creator: creatorLabel(t.creator, t.showCreatorX),
    status: isLive(t) ? t.status : "STEALTH",
    priceHype: price.toString(),
    mcapHype: marketCapHype(s).toString(),
    mcapUsd: hypeUsd ? marketCapUsd(s, hypeUsd).toString() : null,
    progressBps: t.status === "LIVE" ? Number(graduationProgressBps(s, hypeUsd, targetUsd)) : 10_000,
    volume24hHype: (vol24 ?? (await volume24h(db, [t.id])).get(t.id) ?? 0n).toString(),
    volumeHype: big(t.volumeHype).toString(),
    holderCount: t.holderCount,
    createdAt: t.createdAt.toISOString(),
    liveAt: t.liveAt.toISOString(),
    contractAddress: t.contractAddress,
    poolAddress: t.poolAddress,
    change24hBps: change,
  };
}

export async function candles(db: Db, tokenId: string, intervalSec: number, limit = 300): Promise<Candle[]> {
  const since = new Date(Date.now() - intervalSec * limit * 1000);
  const trades = await db.trade.findMany({ where: { tokenId, createdAt: { gte: since } }, orderBy: { createdAt: "asc" }, select: { priceAfter: true, createdAt: true } });
  const prev = await db.trade.findFirst({ where: { tokenId, createdAt: { lt: since } }, orderBy: { createdAt: "desc" }, select: { priceAfter: true } });
  let last = prev ? big(prev.priceAfter) : spotPrice({ virtualHype: CURVE_CONFIG.virtualHype0, virtualToken: CURVE_CONFIG.virtualToken0 });
  const out: Candle[] = [];
  for (const tr of trades) {
    const bucket = Math.floor(tr.createdAt.getTime() / 1000 / intervalSec) * intervalSec;
    const p = big(tr.priceAfter);
    let c = out[out.length - 1];
    if (!c || c.time !== bucket) {
      c = { time: bucket, open: last.toString(), high: last.toString(), low: last.toString(), close: last.toString() };
      out.push(c);
    }
    if (p > BigInt(c.high)) c.high = p.toString();
    if (p < BigInt(c.low)) c.low = p.toString();
    c.close = p.toString();
    last = p;
  }
  return out;
}

export const usdTarget = (usd: number) => BigInt(Math.round(usd)) * WAD;
