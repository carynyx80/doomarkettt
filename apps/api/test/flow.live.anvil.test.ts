import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execSync, spawn, type ChildProcess } from "node:child_process";
import { createPublicClient, createTestClient, createWalletClient, defineChain, erc20Abi, http, type Hex, type PublicClient, type TestClient, type Chain, type Transport } from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { DEAD_ADDRESS, RESERVE_SUPPLY, TOTAL_SUPPLY, parseUnits, tokenAsset } from "@doomarket/shared";
import { v2FactoryAbi, v2RouterAbi } from "@doomarket/token";
import { mockRouterAbi, mockRouterBytecode } from "@doomarket/token/test-artifacts";
import { prisma, resetDb, testEnv, makeApp, login, newAccount, signWithdraw, type App } from "./helpers.js";
import { acct, balanceOf, big, ledgerTotals } from "../src/ledger.js";
import { DepositWatcher } from "../src/chain/watcher.js";
import { WithdrawalWorker } from "../src/services/withdrawals.js";
import { reconcile } from "../src/services/reconcile.js";
import type { Ctx } from "../src/ctx.js";
import type { Env } from "../src/env.js";
import type { GraduationWorker } from "../src/services/graduation.js";

/**
 * LIVE mode against a local Anvil chain: on-chain deposits -> SIWE -> launch -> curve sell-out ->
 * real graduation (ERC-20 deploy, addLiquidityETH on a mock V2 router, LP burned to 0xdead,
 * unsold burned) -> EIP-712 withdrawals broadcast by the company wallet -> ledger + reconcile.
 * Keys below are Anvil's public, well-known dev keys (never use them anywhere real).
 */
const hasAnvil = (() => {
  try {
    execSync("command -v anvil", { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

const KEYS: Hex[] = [
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80", // #0 company wallet
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d", // #1
  "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a", // #2
  "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6", // #3
  "0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a", // #4 deposits before signing in
  "0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba", // #5 reorged deposit
];
const CHAIN_ID = 99901;

describe.skipIf(!hasAnvil)("live mode on Anvil: deposits -> trade -> on-chain graduation -> withdrawals", () => {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const rpc = `http://127.0.0.1:${port}`;
  const chain: Chain = defineChain({ id: CHAIN_ID, name: "anvil", nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 }, rpcUrls: { default: { http: [rpc] } } });
  const accounts = KEYS.map((k) => privateKeyToAccount(k));
  const [company, u1, u2, u3, lateUser, reorgUser] = accounts as [PrivateKeyAccount, PrivateKeyAccount, PrivateKeyAccount, PrivateKeyAccount, PrivateKeyAccount, PrivateKeyAccount];
  const A = (a: { address: string }) => a.address.toLowerCase();

  let anvil: ChildProcess;
  let pc: PublicClient<Transport, Chain>;
  let testClient: TestClient;
  let app: App;
  let ctx: Ctx;
  let env: Env;
  let graduation: GraduationWorker;
  let watcher: DepositWatcher;
  let router: `0x${string}`;
  const cookies: Record<string, string> = {};
  let tokenId = "";

  const wallet = (a: PrivateKeyAccount) => createWalletClient({ chain, transport: http(rpc), account: a });
  const sendHype = async (from: PrivateKeyAccount, to: `0x${string}`, amount: bigint) => {
    const hash = await wallet(from).sendTransaction({ to, value: amount });
    const r = await pc.waitForTransactionReceipt({ hash });
    expect(r.status).toBe("success");
    return r;
  };
  const req = (who: PrivateKeyAccount, method: "GET" | "POST", url: string, payload?: object) => app.inject({ method, url, payload, headers: { cookie: cookies[A(who)]! } });
  const portfolio = async (who: PrivateKeyAccount) => (await req(who, "GET", "/portfolio")).json();
  const buy = async (who: PrivateKeyAccount, id: string, amount: bigint) => {
    const r = await req(who, "POST", `/tokens/${id}/trade`, { side: "buy", amount: amount.toString(), minOut: "0" });
    expect(r.statusCode, r.body).toBe(200);
    return r.json();
  };
  /** Tick the watcher until its cursor has caught up with the confirmed head (viem caches the head ~1s). */
  const syncDeposits = async () => {
    const head = await pc.getBlockNumber({ cacheTime: 0 });
    for (let i = 0; i < 60; i++) {
      await watcher.tick();
      const cursor = (await prisma.chainCursor.findUniqueOrThrow({ where: { id: "deposits" } })).blockNumber;
      if (cursor >= head - BigInt(env.DEPOSIT_CONFIRMATIONS - 1)) return;
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error("deposit watcher did not catch up");
  };
  const erc20 = (address: string, functionName: "balanceOf", owner: string) =>
    pc.readContract({ address: address as `0x${string}`, abi: erc20Abi, functionName, args: [owner as `0x${string}`] });

  beforeAll(async () => {
    anvil = spawn("anvil", ["--chain-id", String(CHAIN_ID), "--port", String(port), "--silent"], { stdio: "ignore" });
    pc = createPublicClient({ chain, transport: http(rpc), pollingInterval: 100 }) as PublicClient<Transport, Chain>;
    testClient = createTestClient({ chain, mode: "anvil", transport: http(rpc) });
    for (let i = 0; ; i++) {
      try {
        await pc.getBlockNumber();
        break;
      } catch {
        if (i > 100) throw new Error("anvil did not start");
        await new Promise((r) => setTimeout(r, 100));
      }
    }
    // a) deploy the test-only V2-shaped router (deploys its own factory + WETH)
    const deployHash = await wallet(company).deployContract({ abi: mockRouterAbi, bytecode: mockRouterBytecode as Hex });
    router = (await pc.waitForTransactionReceipt({ hash: deployHash })).contractAddress!;

    await resetDb();
    env = testEnv({
      MODE: "live",
      RPC_URLS: rpc,
      CHAIN_ID: String(CHAIN_ID),
      DEPOSIT_CONFIRMATIONS: "3",
      DEX_ROUTER_ADDRESS: router,
      COMPANY_WALLET_ADDRESS: company.address,
      COMPANY_WALLET_PRIVATE_KEY: KEYS[0]!,
      DEPOSIT_START_BLOCK: String(await pc.getBlockNumber()),
      HYPE_USD_OVERRIDE: "25",
    });
    ({ app, ctx, graduation } = await makeApp(env));
    expect(ctx.chain?.wallet).toBeDefined();
    expect(ctx.sender).toBeDefined();
    watcher = new DepositWatcher(ctx.db, ctx.chain!, env, ctx.hub, ctx.log);
  });

  afterAll(async () => {
    await app?.close();
    await prisma.$disconnect();
    anvil?.kill("SIGKILL");
  });

  it("b) credits on-chain HYPE deposits after 3 confirmations, exactly once", async () => {
    const deposit = parseUnits("120");
    for (const u of [u1, u2, u3]) await sendHype(u, company.address, deposit);
    await sendHype(lateUser, company.address, parseUnits("7")); // never signed in yet

    // last deposit has only 1 confirmation -> not credited yet
    await watcher.tick();
    expect(await prisma.deposit.count({ where: { fromAddress: A(lateUser) } })).toBe(0);

    await testClient.mine({ blocks: 2 });
    await syncDeposits();
    await watcher.tick(); // idempotent re-run
    await testClient.mine({ blocks: 1 });
    await syncDeposits();

    for (const u of [u1, u2, u3]) cookies[A(u)] = await login(app, u, CHAIN_ID);
    for (const u of [u1, u2, u3]) {
      const p = await portfolio(u);
      expect(p.balances.HYPE).toBe(deposit.toString());
      const deps = (await req(u, "GET", "/me/deposits")).json().deposits;
      expect(deps).toHaveLength(1);
      expect(deps[0].status).toBe("CREDITED");
    }
    expect(await prisma.deposit.count()).toBe(4);
    expect(await prisma.journalEntry.count({ where: { type: "DEPOSIT" } })).toBe(4);

    // a depositor who never signed in has an account waiting for them
    const pre = await prisma.user.findUnique({ where: { address: A(lateUser) } });
    expect(pre).not.toBeNull();
    cookies[A(lateUser)] = await login(app, lateUser, CHAIN_ID);
    expect((await portfolio(lateUser)).balances.HYPE).toBe(parseUnits("7").toString());
  });

  it("c) launch, buy to sell-out (with a sell in between) -> graduating", async () => {
    const r = await req(u1, "POST", "/launches", { name: "Anvil Owl", ticker: "AOWL", description: "live test" });
    expect(r.statusCode, r.body).toBe(200);
    tokenId = r.json().id;
    expect((await portfolio(u1)).balances.HYPE).toBe((parseUnits("120") - parseUnits("0.1")).toString());

    expect((await buy(u1, tokenId, parseUnits("100"))).graduating).toBe(false);
    expect((await buy(u2, tokenId, parseUnits("100"))).graduating).toBe(false);
    expect((await buy(u3, tokenId, parseUnits("90"))).graduating).toBe(false);

    const bal2 = BigInt((await portfolio(u2)).holdings[0].balance);
    const sell = await req(u2, "POST", `/tokens/${tokenId}/trade`, { side: "sell", amount: (bal2 / 2n).toString(), minOut: "0" });
    expect(sell.statusCode, sell.body).toBe(200);
    expect(sell.json().graduating).toBe(false);

    // spend all of u2's HYPE: the curve caps at the remaining supply and refunds the excess
    const all = BigInt((await portfolio(u2)).balances.HYPE);
    const last = await buy(u2, tokenId, all);
    expect(last.graduating).toBe(true);
    expect(BigInt(last.refund)).toBeGreaterThan(0n);

    const t = await prisma.token.findUniqueOrThrow({ where: { id: tokenId } });
    expect(t.status).toBe("GRADUATING");
    expect(big(t.tokensRemaining)).toBe(0n);
    const raised = big(t.realHype) / 10n ** 18n;
    expect(raised).toBeGreaterThanOrEqual(292n);
    expect(raised).toBeLessThanOrEqual(294n);
  });

  it("d) graduates on-chain: ERC-20, pool seeded with 200M + raised HYPE, LP burned, unsold burned", async () => {
    const g0 = await prisma.graduation.findUniqueOrThrow({ where: { tokenId } });
    await graduation.run(tokenId);
    const g = await prisma.graduation.findUniqueOrThrow({ where: { tokenId } });
    expect(g.step).toBe("DONE");
    for (const h of [g.deployTx, g.approveTx, g.liquidityTx, g.burnLpTx]) expect(h).toMatch(/^0x[0-9a-f]{64}$/);

    const t = await prisma.token.findUniqueOrThrow({ where: { id: tokenId } });
    expect(t.status).toBe("GRADUATED");
    const token = t.contractAddress! as `0x${string}`;
    expect(await pc.getCode({ address: token })).toMatch(/^0x[0-9a-f]{10,}/);
    expect(await pc.readContract({ address: token, abi: erc20Abi, functionName: "name" })).toBe("Anvil Owl");
    expect(await pc.readContract({ address: token, abi: erc20Abi, functionName: "symbol" })).toBe("AOWL");
    expect(await pc.readContract({ address: token, abi: erc20Abi, functionName: "totalSupply" })).toBe(TOTAL_SUPPLY);

    const factory = await pc.readContract({ address: router, abi: v2RouterAbi, functionName: "factory" });
    const weth = await pc.readContract({ address: router, abi: v2RouterAbi, functionName: "WETH" });
    const pair = await pc.readContract({ address: factory, abi: v2FactoryAbi, functionName: "getPair", args: [token, weth] });
    expect(pair.toLowerCase()).toBe(t.poolAddress);
    expect(await erc20(token, "balanceOf", pair)).toBe(RESERVE_SUPPLY);
    expect(await erc20(weth, "balanceOf", pair)).toBe(big(g0.hypeAmount));
    // LP: company holds none, all of it sits at 0xdead
    expect(await erc20(pair, "balanceOf", company.address)).toBe(0n);
    expect(await erc20(pair, "balanceOf", DEAD_ADDRESS)).toBeGreaterThan(0n);
    // unsold curve tokens burned (0 here since the curve sold out) and the company holds exactly the users' tokens
    expect(await erc20(token, "balanceOf", DEAD_ADDRESS)).toBe(big(g0.unsoldTokens));
    const userTokens = await prisma.ledgerAccount.aggregate({ where: { kind: "USER", asset: tokenAsset(tokenId) }, _sum: { balance: true } });
    expect(await erc20(token, "balanceOf", company.address)).toBe(big(userTokens._sum.balance));

    // the company wallet paid exactly the raised HYPE into the pool
    const liq = await pc.getTransaction({ hash: g.liquidityTx as Hex });
    expect(liq.from.toLowerCase()).toBe(A(company));
    expect(liq.to?.toLowerCase()).toBe(router.toLowerCase());
    expect(liq.value).toBe(big(g0.hypeAmount));
  });

  it("d2) a curve that graduates on market cap burns its unsold tokens on-chain", async () => {
    const r = await req(u3, "POST", "/launches", { name: "Mcap Moth", ticker: "MOTH", description: "graduates early" });
    expect(r.statusCode, r.body).toBe(200);
    const id2 = r.json().id;
    ctx.price.setOverride("1000000"); // push mcap over GRADUATION_MCAP_USD
    try {
      expect((await buy(u3, id2, parseUnits("1"))).graduating).toBe(true);
    } finally {
      ctx.price.setOverride("25");
    }
    await graduation.run(id2);
    const g = await prisma.graduation.findUniqueOrThrow({ where: { tokenId: id2 } });
    expect(g.step).toBe("DONE");
    const unsold = big(g.unsoldTokens);
    expect(unsold).toBeGreaterThan(0n);
    expect(g.burnUnsoldTx).toMatch(/^0x[0-9a-f]{64}$/);
    const t = await prisma.token.findUniqueOrThrow({ where: { id: id2 } });
    expect(await erc20(t.contractAddress!, "balanceOf", DEAD_ADDRESS)).toBe(unsold);
    expect(await erc20(t.contractAddress!, "balanceOf", t.poolAddress!)).toBe(RESERVE_SUPPLY);
    const held = BigInt((await portfolio(u3)).holdings.find((h: { tokenId: string }) => h.tokenId === id2).balance);
    expect(await erc20(t.contractAddress!, "balanceOf", company.address)).toBe(held);
  });

  it("e) EIP-712 withdrawals of tokens and HYPE are broadcast and confirmed on-chain", async () => {
    // tokens: full balance to a fresh wallet
    const me = (await req(u1, "GET", "/me")).json();
    const bal = BigInt((await portfolio(u1)).holdings.find((h: { tokenId: string }) => h.tokenId === tokenId).balance);
    expect(bal).toBeGreaterThan(0n);
    const fresh = newAccount().address;
    const m = { asset: tokenAsset(tokenId), amount: bal, destination: fresh, nonce: BigInt(me.withdrawNonce), expiry: Math.floor(Date.now() / 1000) + 600 };
    const signature = await signWithdraw(u1, m, CHAIN_ID);
    const r = await req(u1, "POST", "/withdrawals", { ...m, amount: m.amount.toString(), nonce: m.nonce.toString(), signature });
    expect(r.statusCode, r.body).toBe(200);
    expect(r.json().status).toBe("APPROVED");
    await new WithdrawalWorker(ctx).process(r.json().id);
    const w = await prisma.withdrawal.findUniqueOrThrow({ where: { id: r.json().id } });
    expect(w.status).toBe("CONFIRMED");
    expect(w.txHash).toMatch(/^0x[0-9a-f]{64}$/);
    const t = await prisma.token.findUniqueOrThrow({ where: { id: tokenId } });
    expect(await erc20(t.contractAddress!, "balanceOf", fresh)).toBe(bal);
    expect((await portfolio(u1)).holdings.find((h: { tokenId: string }) => h.tokenId === tokenId).balance).toBe("0");

    // HYPE: 5 HYPE to another fresh wallet
    const amount = parseUnits("5");
    const hypeBefore = BigInt((await portfolio(u1)).balances.HYPE);
    const freshH = newAccount().address;
    const m2 = { asset: "HYPE", amount, destination: freshH, nonce: m.nonce + 1n, expiry: Math.floor(Date.now() / 1000) + 600 };
    const r2 = await req(u1, "POST", "/withdrawals", { ...m2, amount: amount.toString(), nonce: m2.nonce.toString(), signature: await signWithdraw(u1, m2, CHAIN_ID) });
    expect(r2.statusCode, r2.body).toBe(200);
    expect(r2.json().status).toBe("APPROVED");
    await new WithdrawalWorker(ctx).process(r2.json().id);
    const w2 = await prisma.withdrawal.findUniqueOrThrow({ where: { id: r2.json().id } });
    expect(w2.status).toBe("CONFIRMED");
    expect(w2.txHash).toMatch(/^0x[0-9a-f]{64}$/);
    expect(await pc.getBalance({ address: freshH })).toBe(amount);
    expect((await portfolio(u1)).balances.HYPE).toBe((hypeBefore - amount).toString());
  });

  it("f) the ledger balances to zero and liabilities are covered on-chain", async () => {
    await syncDeposits(); // company-originated txs (graduation, withdrawals) must not be credited as deposits
    expect(await prisma.deposit.count()).toBe(4);
    for (const t of await ledgerTotals(prisma)) expect(t.total, t.asset).toBe(0n);
    const rec = await reconcile(ctx);
    expect(rec.ok, JSON.stringify(rec)).toBe(true);
    expect(rec.assets.length).toBe(3); // HYPE + 2 graduated tokens
    for (const a of rec.assets) expect(a.onchain).not.toBeNull();
  });

  it("reorg: a credited deposit whose block is reorged out is ORPHANED and reversed", async () => {
    await syncDeposits();
    const snap = await testClient.snapshot();
    const amount = parseUnits("5");
    await sendHype(reorgUser, company.address, amount);
    await testClient.mine({ blocks: 2 });
    await syncDeposits();
    const user = await prisma.user.findUniqueOrThrow({ where: { address: A(reorgUser) } });
    const userHype = acct.user(user.id, "HYPE").id;
    expect(await balanceOf(prisma, userHype)).toBe(amount);
    expect((await prisma.deposit.findFirstOrThrow({ where: { fromAddress: A(reorgUser) } })).status).toBe("CREDITED");

    // fork: back to before the deposit, a different tx lands, and the new chain grows past the old one
    await testClient.revert({ id: snap });
    await sendHype(lateUser, newAccount().address, parseUnits("1"));
    await testClient.mine({ blocks: 3 });
    await syncDeposits();

    expect((await prisma.deposit.findFirstOrThrow({ where: { fromAddress: A(reorgUser) } })).status).toBe("ORPHANED");
    expect(await balanceOf(prisma, userHype)).toBe(0n);
    expect(await prisma.journalEntry.count({ where: { type: "DEPOSIT_REORG" } })).toBe(1);
    for (const t of await ledgerTotals(prisma)) expect(t.total, t.asset).toBe(0n);
    expect((await reconcile(ctx)).ok).toBe(true);
  });
});
