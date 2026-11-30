import { PAPER_STARTING_HYPE, shadeHandle } from "@doomarket/shared";
import type { User } from "@prisma/client";
import { acct, transfer, type Db, type Tx } from "../ledger.js";
import type { Env } from "../env.js";

export async function getOrCreateUser(db: Db, address: string, _env: Env): Promise<User> {
  const a = address.toLowerCase();
  const existing = await db.user.findUnique({ where: { address: a } });
  if (existing) return existing;
  try {
    return await db.user.create({ data: { address: a } });
  } catch {
    return db.user.findUniqueOrThrow({ where: { address: a } });
  }
}

/** Paper mode: every user gets 100 Paper HYPE once. */
export async function fundPaper(tx: Tx, user: User) {
  const fresh = await tx.user.updateMany({ where: { id: user.id, paperFunded: false }, data: { paperFunded: true } });
  if (fresh.count === 1) await transfer(tx, "PAPER_FAUCET", user.id, acct.faucet("HYPE"), acct.user(user.id, "HYPE"), PAPER_STARTING_HYPE);
}

export const creatorLabel = (u: Pick<User, "handleNo" | "xHandle">, showX: boolean) =>
  showX && u.xHandle ? `@${u.xHandle.replace(/^@/, "")}` : shadeHandle(u.handleNo);
