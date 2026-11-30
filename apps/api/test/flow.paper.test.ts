import { afterAll, beforeAll, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { parseUnits, tokenAsset } from "@doomarket/shared";
import { prisma, resetDb, testEnv, makeApp, login, newAccount, signWithdraw, type App } from "./helpers.js";
import { ledgerTotals } from "../src/ledger.js";
import { WithdrawalWorker } from "../src/services/withdrawals.js";
import { reconcile } from "../src/services/reconcile.js";
import type { Ctx } from "../src/ctx.js";
import type { GraduationWorker } from "../src/services/graduation.js";

/**
 * Paper mode end-to-end: SIWE -> launch -> 3 wallets buy -> one sells -> graduation ->
 * a holder withdraws real tokens to a fresh address -> ledger reconciles to zero.
 * Every response/ws message is recorded and checked for leaks of OTHER users' data.
 */
describe("paper mode end-to-end + privacy", () => {
  let app: App;
  let ctx: Ctx;
  let graduation: GraduationWorker;
  const creator = newAccount();
  const [u1, u2, u3] = [newAccount(), newAccount(), newAccount()];
  const cookies: Record<string, string> = {};
  /** responses as seen by: "public" (anon), or a specific user address */
  const seen: { viewer: string; url: string; body: string }[] = [];
  const wsSeen: { channel: string; data: string }[] = [];
  let tokenId = "";
  const sizes: Record<string, string[]> = {}; // private amounts per user

  const req = async (viewer: string, method: "GET" | "POST" | "PATCH", url: string, payload?: object) => {
    const res = await app.inject({ method, url, payload, headers: viewer === "public" ? {} : { cookie: cookies[viewer] } });
    seen.push({ viewer, url, body: res.body });
    return res;
  };

  beforeAll(async () => {
    await resetDb();
    ({ app, ctx, graduation } = await makeApp(testEnv({ HYPE_USD_OVERRIDE: "25" })));
    ctx.hub.tap = (channel, data) => wsSeen.push({ channel, data });
    for (const a of [creator, u1, u2, u3]) cookies[a.address.toLowerCase()] = await login(app, a);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  const C = () => creator.address.toLowerCase();
  const A = (a: { address: string }) => a.address.toLowerCase();

  it("gives every paper user 100 Paper HYPE", async () => {
    const p = (await req(A(u1), "GET", "/portfolio")).json();
    expect(p.balances.HYPE).toBe(parseUnits("100").toString());
  });

  it("launches a token (fee debited off-chain)", async () => {
    const r = await req(C(), "POST", "/launches", { name: "Night Owl", ticker: "OWL", description: "hoot", socials: { x: "nightowl" } });
    expect(r.statusCode).toBe(200);
    tokenId = r.json().id;
    const p = (await req(C(), "GET", "/portfolio")).json();
    expect(p.balances.HYPE).toBe(parseUnits("99.9").toString());
    const pub = (await req("public", "GET", `/tokens/${tokenId}`)).json();
    expect(pub.creator).toMatch(/^Shade #\d{4}$/);
  });

  it("3 wallets buy privately and one sells", async () => {
    for (const [u, amt] of [[u1, "40.123456789"], [u2, "60.987654321"], [u3, "25.555555555"]] as const) {
      const q = (await req(A(u), "GET", `/tokens/${tokenId}/quote?side=buy&amount=${parseUnits(amt)}`)).json();
      const minOut = (BigInt(q.out) * 99n) / 100n;
      const r = await req(A(u), "POST", `/tokens/${tokenId}/trade`, { side: "buy", amount: parseUnits(amt).toString(), minOut: minOut.toString() });
      expect(r.statusCode).toBe(200);
      (sizes[A(u)] ??= []).push(r.json().tokenAmount, r.json().hypeAmount);
    }
    const p2 = (await req(A(u2), "GET", "/portfolio")).json();
    const bal = BigInt(p2.holdings[0].balance);
    const r = await req(A(u2), "POST", `/tokens/${tokenId}/trade`, { side: "sell", amount: (bal / 2n).toString(), minOut: "0" });
    expect(r.statusCode).toBe(200);
    sizes[A(u2)].push(r.json().tokenAmount, r.json().hypeAmount);

    const pub = (await req("public", "GET", `/tokens/${tokenId}`)).json();
    expect(pub.holderCount).toBe(3);
    expect(BigInt(pub.volumeHype)).toBeGreaterThan(0n);
    const feed = (await req("public", "GET", `/feed?tokenId=${tokenId}`)).json().feed;
    expect(feed).toHaveLength(4);
    expect(Object.keys(feed[0]).sort()).toEqual(["at", "side", "ticker", "tokenId"]);
    await req("public", "GET", `/tokens/${tokenId}/candles?interval=60`);
    await req("public", "GET", "/tokens?tab=trending");
    await req("public", "GET", "/stats");
    await req("public", "GET", "/leaderboard");
  });

  it("graduates when the curve hits its target: deploys token, seeds pool, burns LP", async () => {
    ctx.price.setOverride("1000000"); // push mcap over GRADUATION_MCAP_USD
    const r = await req(A(u3), "POST", `/tokens/${tokenId}/trade`, { side: "buy", amount: parseUnits("1").toString(), minOut: "0" });
    expect(r.json().graduating).toBe(true);
    sizes[A(u3)].push(r.json().tokenAmount, r.json().hypeAmount);
    const closed = await req(A(u1), "POST", `/tokens/${tokenId}/trade`, { side: "buy", amount: parseUnits("1").toString(), minOut: "0" });
    expect(closed.json().error).toBe("CURVE_CLOSED");
    await graduation.run(tokenId);
    const t = (await req("public", "GET", `/tokens/${tokenId}`)).json();
    expect(t.status).toBe("GRADUATED");
    expect(t.contractAddress).toMatch(/^0x[0-9a-f]{40}$/);
    expect(t.poolAddress).toMatch(/^0x[0-9a-f]{40}$/);
    const g = await prisma.graduation.findUniqueOrThrow({ where: { tokenId } });
    expect(g.step).toBe("DONE");
    expect(g.burnLpTx).toBeTruthy();
  });

  it("a holder withdraws real tokens to a fresh address", async () => {
    const me = (await req(A(u1), "GET", "/me")).json();
    const p = (await req(A(u1), "GET", "/portfolio")).json();
    const bal = BigInt(p.holdings[0].balance);
    const fresh = newAccount().address;
    const expiry = Math.floor(Date.now() / 1000) + 600;
    const m = { asset: tokenAsset(tokenId), amount: bal, destination: fresh, nonce: BigInt(me.withdrawNonce), expiry };
    const signature = await signWithdraw(u1, m);
    // wrong signer is rejected
    const bad = await req(A(u1), "POST", "/withdrawals", { ...m, amount: m.amount.toString(), nonce: m.nonce.toString(), signature: await signWithdraw(u2, m) });
    expect(bad.statusCode).toBe(401);
    const r = await req(A(u1), "POST", "/withdrawals", { ...m, amount: m.amount.toString(), nonce: m.nonce.toString(), signature });
    expect(r.statusCode).toBe(200);
    expect(r.json().status).toBe("APPROVED");
    // replay is rejected
    const replay = await req(A(u1), "POST", "/withdrawals", { ...m, amount: m.amount.toString(), nonce: m.nonce.toString(), signature });
    expect(replay.json().error).toBe("BAD_NONCE");
    await new WithdrawalWorker(ctx).process(r.json().id);
    const ws = (await req(A(u1), "GET", "/me/withdrawals")).json().withdrawals;
    expect(ws[0].status).toBe("CONFIRMED");
    const after = (await req(A(u1), "GET", "/portfolio")).json();
    expect(after.holdings[0].balance).toBe("0");
  });

  it("the ledger balances to zero and reconciles", async () => {
    const totals = await ledgerTotals(prisma);
    for (const t of totals) expect(t.total, t.asset).toBe(0n);
    expect((await reconcile(ctx)).ok).toBe(true);
  });

  it("PRIVACY: price ticks never carry volume or sizes", async () => {
    await new Promise((r) => setTimeout(r, 1700)); // let coalesced ticks flush
    const ticks = wsSeen.filter((m) => m.channel === "prices").map((m) => JSON.parse(m.data).data);
    expect(ticks.length).toBeGreaterThan(0);
    for (const t of ticks) expect(Object.keys(t).sort()).toEqual(["holderCount", "id", "mcapHype", "priceHype", "progressBps", "status"]);
  });

  it("PRIVACY: no API or websocket response leaks another user's wallet, size or balance", async () => {
    const users = [C(), A(u1), A(u2), A(u3)];
    // balances per user (private)
    for (const u of users) {
      const accts = await prisma.ledgerAccount.findMany({ where: { user: undefined, kind: "USER", userId: (await prisma.user.findUniqueOrThrow({ where: { address: u } })).id } });
      for (const a of accts) if (BigInt(a.balance.toFixed(0)) > 0n) (sizes[u] ??= []).push(a.balance.toFixed(0));
    }
    const checksum = (a: string) => [a, a.toLowerCase(), a.slice(2), a.slice(2).toUpperCase()];
    // addresses: substring match; amounts: exact JSON string value match ("123...")
    const leaks = (body: string, secret: string) =>
      /^\d+$/.test(secret) ? body.includes(`"${secret}"`) : body.toLowerCase().includes(secret.toLowerCase());
    const secretsOf = (u: string) => [...checksum(u), ...(sizes[u] ?? [])].filter((s) => s.length >= 8);

    let checked = 0;
    for (const r of seen) {
      for (const other of users) {
        if (other === r.viewer) continue;
        for (const secret of secretsOf(other)) {
          checked++;
          expect(leaks(r.body, secret), `${r.viewer} saw ${other}'s data (${secret}) at ${r.url}`).toBe(false);
        }
      }
      if (r.viewer === "public") expect(r.body).not.toMatch(/"(address|wallet|userId|balance|tokenAmount|hypeAmount)"/);
    }
    for (const m of wsSeen) {
      const owner = m.channel.startsWith("account:") ? m.channel.slice(8) : null;
      for (const other of users) {
        if (other === owner) continue;
        for (const secret of secretsOf(other)) expect(leaks(m.data, secret), `ws ${m.channel} leaked ${other}`).toBe(false);
      }
    }
    expect(checked).toBeGreaterThan(100);
    expect(wsSeen.some((m) => m.channel === "prices")).toBe(true);
    expect(wsSeen.some((m) => m.channel === "feed")).toBe(true);
  });

  it("PRIVACY: the websocket refuses another wallet's private channel", async () => {
    await app.listen({ port: 0, host: "127.0.0.1" });
    const port = (app.server.address() as { port: number }).port;
    const wsTok = (await app.inject({ method: "GET", url: "/auth/ws-token", headers: { cookie: cookies[A(u1)] } })).json().token;
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?token=${wsTok}`);
    await new Promise((r) => ws.once("open", r));
    const replies: string[] = [];
    ws.on("message", (d) => replies.push(d.toString()));
    ws.send(JSON.stringify({ op: "sub", channel: `account:${A(u2)}` }));
    ws.send(JSON.stringify({ op: "sub", channel: "account" }));
    await new Promise((r) => setTimeout(r, 300));
    expect(replies[0]).toContain("unauthorized");
    expect(replies[1]).toContain(`account:${A(u1)}`);
    // anonymous socket cannot subscribe to any account channel
    const anon = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    await new Promise((r) => anon.once("open", r));
    const anonReplies: string[] = [];
    anon.on("message", (d) => anonReplies.push(d.toString()));
    anon.send(JSON.stringify({ op: "sub", channel: `account:${A(u1)}` }));
    await new Promise((r) => setTimeout(r, 300));
    expect(anonReplies[0]).toContain("unauthorized");
    ws.close();
    anon.close();
  });

  it("PRIVACY: private endpoints require a session and only return the caller's data", async () => {
    for (const url of ["/portfolio", "/me", "/me/trades", "/me/withdrawals", "/me/deposits"]) {
      expect((await app.inject({ method: "GET", url })).statusCode).toBe(401);
    }
    const t2 = (await app.inject({ method: "GET", url: "/me/trades", headers: { cookie: cookies[A(u2)] } })).json().trades;
    expect(t2).toHaveLength(2);
    expect((await app.inject({ method: "GET", url: "/admin/overview", headers: { cookie: cookies[A(u1)] } })).statusCode).toBe(403);
  });
});
