import { parseAbiItem, type Log } from "viem";
import type { PrismaClient } from "@prisma/client";
import type { Logger } from "pino";
import { acct, big, dec, post } from "../ledger.js";
import { getOrCreateUser } from "../services/users.js";
import type { Chainish } from "./clients.js";
import type { Env } from "../env.js";
import type { Hub } from "../hub.js";
import { updateSettings } from "../settings.js";

const transferEvent = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");
const REORG_DEPTH = 20n;
const CURSOR = "deposits";

/**
 * Scans every block for native HYPE transfers and USDC Transfer events into the company
 * wallet and credits the sender after N confirmations. Idempotent by (txHash, logIndex),
 * resumable from a saved cursor, re-checks the last 20 blocks for reorgs.
 */
export class DepositWatcher {
  private stopped = false;
  constructor(
    private db: PrismaClient,
    private c: Chainish,
    private env: Env,
    private hub: Hub,
    private log: Logger,
  ) {}

  async start(intervalMs = 2000) {
    while (!this.stopped) {
      try {
        await this.tick();
      } catch (e) {
        this.log.error({ err: e }, "deposit watcher tick failed");
      }
      await new Promise((r) => setTimeout(r, intervalMs));
    }
  }
  stop() {
    this.stopped = true;
  }

  async tick() {
    const head = await this.c.publicClient.getBlockNumber();
    const confirmedHead = head - BigInt(this.env.DEPOSIT_CONFIRMATIONS - 1);
    let cursor = (await this.db.chainCursor.findUnique({ where: { id: CURSOR } }))?.blockNumber;
    if (cursor === undefined) {
      cursor = (this.env.DEPOSIT_START_BLOCK ?? confirmedHead) - 1n;
      await this.db.chainCursor.create({ data: { id: CURSOR, blockNumber: cursor } });
    }
    await this.checkReorgs();
    cursor = (await this.db.chainCursor.findUniqueOrThrow({ where: { id: CURSOR } })).blockNumber;

    const maxBatch = 50n;
    const to = confirmedHead < cursor + maxBatch ? confirmedHead : cursor + maxBatch;
    for (let n = cursor + 1n; n <= to; n++) await this.processBlock(n);
  }

  private async processBlock(n: bigint) {
    const block = await this.c.publicClient.getBlock({ blockNumber: n, includeTransactions: true });
    const company = this.c.company;
    const natives = block.transactions.filter((t) => t.to?.toLowerCase() === company && t.value > 0n && t.from.toLowerCase() !== company);
    const credits: { txHash: string; logIndex: number; from: string; asset: string; amount: bigint }[] = [];
    for (const t of natives) {
      const r = await this.c.publicClient.getTransactionReceipt({ hash: t.hash });
      if (r.status === "success") credits.push({ txHash: t.hash, logIndex: -1, from: t.from, asset: "HYPE", amount: t.value });
    }
    if (this.env.USDC_ADDRESS) {
      const logs = (await this.c.publicClient.getLogs({
        address: this.env.USDC_ADDRESS as `0x${string}`,
        event: transferEvent,
        args: { to: company },
        blockHash: block.hash!,
      })) as Log<bigint, number, false, typeof transferEvent>[];
      for (const l of logs) {
        if (!l.args.from || !l.args.value || l.args.from.toLowerCase() === company) continue;
        credits.push({ txHash: l.transactionHash!, logIndex: l.logIndex!, from: l.args.from, asset: "USDC", amount: l.args.value });
      }
    }

    await this.db.$transaction(async (tx) => {
      for (const c of credits) {
        const exists = await tx.deposit.findUnique({ where: { txHash_logIndex: { txHash: c.txHash, logIndex: c.logIndex } } });
        if (exists && exists.status === "CREDITED") continue;
        const user = await getOrCreateUser(tx, c.from, this.env);
        if (exists) {
          await tx.deposit.update({ where: { id: exists.id }, data: { status: "CREDITED", blockNumber: n, blockHash: block.hash! } });
        } else {
          await tx.deposit.create({
            data: { txHash: c.txHash, logIndex: c.logIndex, fromAddress: c.from.toLowerCase(), userId: user.id, asset: c.asset, amount: dec(c.amount), blockNumber: n, blockHash: block.hash! },
          });
        }
        await post(tx, "DEPOSIT", `${c.txHash}:${c.logIndex}`, [
          { account: acct.external(c.asset), amount: -c.amount },
          { account: acct.user(user.id, c.asset), amount: c.amount },
        ]);
        this.hub.account(c.from, { type: "deposit", asset: c.asset, amount: c.amount.toString(), txHash: c.txHash });
      }
      await tx.processedBlock.upsert({ where: { number: n }, create: { number: n, hash: block.hash! }, update: { hash: block.hash! } });
      await tx.processedBlock.deleteMany({ where: { number: { lt: n - REORG_DEPTH * 2n } } });
      await tx.chainCursor.update({ where: { id: CURSOR }, data: { blockNumber: n } });
    });
    if (credits.length) this.log.info({ block: n.toString(), count: credits.length }, "deposits credited");
  }

  /** Compare stored hashes of the last 20 processed blocks; roll back from the first mismatch. */
  private async checkReorgs() {
    const recent = await this.db.processedBlock.findMany({ orderBy: { number: "desc" }, take: Number(REORG_DEPTH) });
    let forkAt: bigint | null = null;
    for (const b of recent.reverse()) {
      const onchain = await this.c.publicClient.getBlock({ blockNumber: b.number }).catch(() => null);
      if (!onchain || onchain.hash !== b.hash) {
        forkAt = b.number;
        break;
      }
    }
    if (forkAt === null) return;
    this.log.warn({ forkAt: forkAt.toString() }, "reorg detected; reversing deposits");
    let negative = false;
    await this.db.$transaction(async (tx) => {
      const orphaned = await tx.deposit.findMany({ where: { blockNumber: { gte: forkAt! }, status: "CREDITED" } });
      for (const d of orphaned) {
        await post(tx, "DEPOSIT_REORG", `${d.txHash}:${d.logIndex}`, [
          { account: acct.user(d.userId, d.asset), amount: -big(d.amount) },
          { account: acct.external(d.asset), amount: big(d.amount) },
        ], { allowNegative: true });
        await tx.deposit.update({ where: { id: d.id }, data: { status: "ORPHANED" } });
        const bal = await tx.ledgerAccount.findUnique({ where: { id: acct.user(d.userId, d.asset).id } });
        if (big(bal?.balance) < 0n) negative = true;
      }
      await tx.processedBlock.deleteMany({ where: { number: { gte: forkAt! } } });
      await tx.chainCursor.update({ where: { id: CURSOR }, data: { blockNumber: forkAt! - 1n } });
    });
    if (negative) {
      await updateSettings(this.db, this.env, { pauseWithdrawals: true, reconciliationPaused: true });
      this.log.error("reorg left a negative balance; withdrawals auto-paused");
    }
  }
}
