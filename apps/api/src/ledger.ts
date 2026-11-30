import { Prisma, type AccountKind, type PrismaClient } from "@prisma/client";

export type Tx = Prisma.TransactionClient;
export type Db = PrismaClient | Tx;

/** Accounts that represent the outside world / issuance and may go negative. */
const SOURCE_KINDS: AccountKind[] = ["EXTERNAL", "MINT", "FAUCET"];
export const isSourceKind = (k: AccountKind) => SOURCE_KINDS.includes(k);

export const dec = (v: bigint) => new Prisma.Decimal(v.toString());
export const big = (d: Prisma.Decimal | string | number | bigint | null | undefined): bigint => {
  if (d === null || d === undefined) return 0n;
  if (typeof d === "bigint") return d;
  if (typeof d === "number") return BigInt(d);
  return BigInt(typeof d === "string" ? d : d.toFixed(0));
};

export const acct = {
  user: (userId: string, asset: string) => ({ id: `USER:${userId}:${asset}`, kind: "USER" as const, userId, asset }),
  curve: (tokenId: string, asset: string) => ({ id: `CURVE:${tokenId}:${asset}`, kind: "CURVE" as const, tokenId, asset }),
  reserve: (tokenId: string) => ({ id: `RESERVE:${tokenId}`, kind: "RESERVE" as const, tokenId, asset: `TOKEN:${tokenId}` }),
  mint: (tokenId: string) => ({ id: `MINT:${tokenId}`, kind: "MINT" as const, tokenId, asset: `TOKEN:${tokenId}` }),
  platform: (asset: string) => ({ id: `PLATFORM_FEES:${asset}`, kind: "PLATFORM_FEES" as const, asset }),
  hold: (asset: string) => ({ id: `WITHDRAW_HOLD:${asset}`, kind: "WITHDRAW_HOLD" as const, asset }),
  external: (asset: string) => ({ id: `EXTERNAL:${asset}`, kind: "EXTERNAL" as const, asset }),
  faucet: (asset: string) => ({ id: `FAUCET:${asset}`, kind: "FAUCET" as const, asset }),
};
export type AcctRef = ReturnType<(typeof acct)[keyof typeof acct]>;

export class LedgerError extends Error {
  constructor(
    message: string,
    public code = "INSUFFICIENT_BALANCE",
  ) {
    super(message);
  }
}

async function ensureAccounts(tx: Tx, refs: AcctRef[]) {
  const unique = new Map(refs.map((r) => [r.id, r]));
  await tx.ledgerAccount.createMany({
    data: [...unique.values()].map((r) => ({
      id: r.id,
      kind: r.kind,
      asset: r.asset,
      userId: "userId" in r ? r.userId : null,
      tokenId: "tokenId" in r ? r.tokenId : null,
    })),
    skipDuplicates: true,
  });
}

/** Row-lock accounts in deterministic id order to avoid deadlocks. */
export async function lockAccounts(tx: Tx, refs: AcctRef[]) {
  await ensureAccounts(tx, refs);
  const ids = [...new Set(refs.map((r) => r.id))].sort();
  const rows = await tx.$queryRaw<{ id: string; balance: Prisma.Decimal }[]>`
    SELECT id, balance FROM "LedgerAccount" WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
  return new Map(rows.map((r) => [r.id, big(r.balance)]));
}

export interface Line {
  account: AcctRef;
  amount: bigint; // + credit to account balance, - debit
}

/**
 * Post a balanced journal entry. Every asset's lines must sum to zero.
 * Non-source accounts may never go negative (unless allowNegative for reorg reversals).
 */
export async function post(tx: Tx, type: string, ref: string | null, lines: Line[], opts: { allowNegative?: boolean } = {}) {
  const nonZero = lines.filter((l) => l.amount !== 0n);
  if (nonZero.length === 0) return null;
  const sums = new Map<string, bigint>();
  for (const l of nonZero) sums.set(l.account.asset, (sums.get(l.account.asset) ?? 0n) + l.amount);
  for (const [asset, s] of sums) if (s !== 0n) throw new Error(`unbalanced entry for ${asset}: ${s}`);

  await lockAccounts(tx, nonZero.map((l) => l.account));
  const entry = await tx.journalEntry.create({ data: { type, ref } });
  for (const l of nonZero) {
    const updated = await tx.ledgerAccount.update({
      where: { id: l.account.id },
      data: { balance: { increment: dec(l.amount) } },
      select: { balance: true, kind: true },
    });
    if (!opts.allowNegative && !isSourceKind(updated.kind) && big(updated.balance) < 0n) {
      throw new LedgerError(`insufficient balance in ${l.account.kind} ${l.account.asset}`);
    }
  }
  await tx.posting.createMany({
    data: nonZero.map((l) => ({ entryId: entry.id, accountId: l.account.id, asset: l.account.asset, amount: dec(l.amount) })),
  });
  return entry.id;
}

/** Shorthand: move `amount` from one account to another (same asset). */
export const transfer = (tx: Tx, type: string, ref: string | null, from: AcctRef, to: AcctRef, amount: bigint, opts?: { allowNegative?: boolean }) =>
  post(tx, type, ref, [
    { account: from, amount: -amount },
    { account: to, amount },
  ], opts);

export async function balanceOf(db: Db, accountId: string): Promise<bigint> {
  const a = await db.ledgerAccount.findUnique({ where: { id: accountId }, select: { balance: true } });
  return big(a?.balance);
}

/** Sum of every posting per asset. In a correct double-entry ledger, all are zero. */
export async function ledgerTotals(db: Db) {
  const rows = await db.$queryRaw<{ asset: string; total: Prisma.Decimal }[]>`
    SELECT asset, COALESCE(SUM(balance),0) AS total FROM "LedgerAccount" GROUP BY asset`;
  return rows.map((r) => ({ asset: r.asset, total: big(r.total) }));
}

/** Internal liabilities for an asset: everything held by non-source accounts. */
export async function liabilities(db: Db, asset: string): Promise<bigint> {
  const rows = await db.$queryRaw<{ total: Prisma.Decimal | null }[]>`
    SELECT SUM(balance) AS total FROM "LedgerAccount"
    WHERE asset = ${asset} AND kind NOT IN ('EXTERNAL','MINT','FAUCET')`;
  return big(rows[0]?.total ?? null);
}
