import { DEAD_ADDRESS, RESERVE_SUPPLY, TOTAL_SUPPLY, tokenAsset } from "@doomarket/shared";
import { doomarketTokenAbi, doomarketTokenBytecode, v2FactoryAbi, v2RouterAbi } from "@doomarket/token";
import { encodeDeployData, encodeFunctionData, erc20Abi, keccak256, toHex, type Hex, type TransactionReceipt } from "viem";
import type { Graduation, GraduationStep } from "@prisma/client";
import { acct, big, post } from "../ledger.js";
import type { Ctx } from "../ctx.js";
import { broadcastTick } from "./trading.js";

const ORDER: GraduationStep[] = ["DEPLOY", "APPROVE", "ADD_LIQUIDITY", "BURN_LP", "BURN_UNSOLD", "FINALIZE", "DONE"];
const nextStep = (s: GraduationStep) => ORDER[ORDER.indexOf(s) + 1]!;
const fakeAddr = (seed: string) => `0x${keccak256(toHex(seed)).slice(26)}` as `0x${string}`;

/**
 * Graduation: deploy ERC-20 from the company wallet -> approve router -> addLiquidityETH
 * (raised HYPE + 200M reserve) -> burn LP to 0xdead -> burn unsold curve tokens -> finalize.
 * Each step persists its tx hash first, so retries are idempotent.
 */
export class GraduationWorker {
  private running = false;
  private timer?: NodeJS.Timeout;
  constructor(private ctx: Ctx) {}

  start(intervalMs = 10_000) {
    this.timer = setInterval(() => void this.runAll(), intervalMs);
    void this.runAll();
  }
  stop() {
    clearInterval(this.timer);
  }
  kick = (_tokenId?: string) => void this.runAll();

  async runAll() {
    if (this.running) return;
    this.running = true;
    try {
      const jobs = await this.ctx.db.graduation.findMany({ where: { step: { not: "DONE" }, attempts: { lt: 25 } } });
      for (const j of jobs) await this.run(j.tokenId).catch(() => undefined);
    } finally {
      this.running = false;
    }
  }

  private inflight = new Map<string, Promise<void>>();

  /** Runs (or joins an in-flight run of) the graduation for a token. */
  run(tokenId: string): Promise<void> {
    const existing = this.inflight.get(tokenId);
    if (existing) return existing;
    const p = this.runInner(tokenId).finally(() => this.inflight.delete(tokenId));
    this.inflight.set(tokenId, p);
    return p;
  }

  private async runInner(tokenId: string) {
    const { db } = this.ctx;
    let g = await db.graduation.findUniqueOrThrow({ where: { tokenId } });
    try {
      while (g.step !== "DONE") {
        g = await this.step(g);
      }
    } catch (e) {
      this.ctx.log.error({ err: e, tokenId, step: g.step }, "graduation step failed");
      await db.graduation.update({ where: { tokenId }, data: { attempts: { increment: 1 }, lastError: String(e).slice(0, 500) } });
      throw e;
    }
  }

  /** Send (or recover) one step tx. `field` stores the hash before waiting. */
  private async tx(g: Graduation, field: "deployTx" | "approveTx" | "liquidityTx" | "burnLpTx" | "burnUnsoldTx", req: { to?: `0x${string}`; data: Hex; value?: bigint }): Promise<TransactionReceipt> {
    const sender = this.ctx.sender!;
    const existing = g[field];
    if (existing) {
      const r = await sender.receipt(existing as Hex);
      if (r && r.status === "success") return r;
      if (!r) {
        const waited = await sender.waitAny([existing as Hex], 60_000);
        if (waited?.status === "success") return waited;
        if (waited === null) throw new Error(`${field} ${existing} still pending`);
      }
    }
    const r = await sender.send(req, async (hash) => {
      await this.ctx.db.graduation.update({ where: { id: g.id }, data: { [field]: hash } });
    });
    if (r.status !== "success") {
      await this.ctx.db.graduation.update({ where: { id: g.id }, data: { [field]: null } });
      throw new Error(`${field} reverted: ${r.transactionHash}`);
    }
    return r;
  }

  private async step(g: Graduation): Promise<Graduation> {
    const { db, env } = this.ctx;
    const token = await db.token.findUniqueOrThrow({ where: { id: g.tokenId } });
    const paper = env.MODE === "paper";
    const save = (data: Partial<Graduation>) => db.graduation.update({ where: { id: g.id }, data: { ...data, step: nextStep(g.step), lastError: null } });
    const company = this.ctx.chain?.company;

    switch (g.step) {
      case "DEPLOY": {
        if (paper) return save({ tokenAddress: fakeAddr(`token:${g.tokenId}`), deployTx: `paper:${g.tokenId}` });
        const data = encodeDeployData({ abi: doomarketTokenAbi, bytecode: doomarketTokenBytecode, args: [token.name, token.ticker, TOTAL_SUPPLY, company!] });
        const r = await this.tx(g, "deployTx", { data });
        if (!r.contractAddress) throw new Error("no contract address in receipt");
        return save({ tokenAddress: r.contractAddress.toLowerCase() });
      }
      case "APPROVE": {
        if (paper) return save({});
        const router = this.router();
        await this.tx(g, "approveTx", { to: g.tokenAddress as `0x${string}`, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [router, RESERVE_SUPPLY] }) });
        return save({});
      }
      case "ADD_LIQUIDITY": {
        if (paper) return save({ pairAddress: fakeAddr(`pair:${g.tokenId}`) });
        const router = this.router();
        const hype = big(g.hypeAmount);
        const deadline = BigInt(Math.floor(Date.now() / 1000) + 1800);
        await this.tx(g, "liquidityTx", {
          to: router,
          value: hype,
          data: encodeFunctionData({ abi: v2RouterAbi, functionName: "addLiquidityETH", args: [g.tokenAddress as `0x${string}`, RESERVE_SUPPLY, (RESERVE_SUPPLY * 99n) / 100n, (hype * 99n) / 100n, company!, deadline] }),
        });
        const pc = this.ctx.chain!.publicClient;
        const factory = await pc.readContract({ address: router, abi: v2RouterAbi, functionName: "factory" });
        const weth = await pc.readContract({ address: router, abi: v2RouterAbi, functionName: "WETH" });
        const pair = await pc.readContract({ address: factory, abi: v2FactoryAbi, functionName: "getPair", args: [g.tokenAddress as `0x${string}`, weth] });
        return save({ pairAddress: pair.toLowerCase() });
      }
      case "BURN_LP": {
        if (paper) return save({ burnLpTx: `paper:lp:${g.tokenId}` });
        const pc = this.ctx.chain!.publicClient;
        const lp = await pc.readContract({ address: g.pairAddress as `0x${string}`, abi: erc20Abi, functionName: "balanceOf", args: [company!] });
        if (lp > 0n) await this.tx(g, "burnLpTx", { to: g.pairAddress as `0x${string}`, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [DEAD_ADDRESS, lp] }) });
        return save({});
      }
      case "BURN_UNSOLD": {
        const unsold = big(g.unsoldTokens);
        if (!paper && unsold > 0n)
          await this.tx(g, "burnUnsoldTx", { to: g.tokenAddress as `0x${string}`, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [DEAD_ADDRESS, unsold] }) });
        return save({});
      }
      case "FINALIZE": {
        const asset = tokenAsset(g.tokenId);
        await db.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM "Token" WHERE id = ${g.tokenId} FOR UPDATE`;
          const t = await tx.token.findUniqueOrThrow({ where: { id: g.tokenId } });
          if (t.status === "GRADUATED") return;
          // Raised HYPE and the reserve went into the pool; unsold curve tokens were burned.
          await post(tx, "GRADUATION", g.tokenId, [
            { account: acct.curve(g.tokenId, "HYPE"), amount: -big(t.realHype) },
            { account: acct.external("HYPE"), amount: big(t.realHype) },
          ]);
          await post(tx, "GRADUATION_TOKENS", g.tokenId, [
            { account: acct.reserve(g.tokenId), amount: -RESERVE_SUPPLY },
            { account: acct.curve(g.tokenId, asset), amount: -big(t.tokensRemaining) },
            { account: acct.external(asset), amount: RESERVE_SUPPLY + big(t.tokensRemaining) },
          ]);
          await tx.token.update({
            where: { id: g.tokenId },
            data: { status: "GRADUATED", graduatedAt: new Date(), contractAddress: g.tokenAddress, poolAddress: g.pairAddress, realHype: 0 },
          });
        });
        const t = await db.token.findUniqueOrThrow({ where: { id: g.tokenId } });
        await broadcastTick(this.ctx, t, { immediate: true });
        this.ctx.log.info({ tokenId: g.tokenId, contract: g.tokenAddress }, "token graduated");
        return save({});
      }
      default:
        return g;
    }
  }

  private router(): `0x${string}` {
    const r = this.ctx.env.DEX_ROUTER_ADDRESS;
    if (!r) throw new Error("DEX_ROUTER_ADDRESS not configured");
    return r as `0x${string}`;
  }
}
