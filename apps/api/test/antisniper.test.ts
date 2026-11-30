import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { parseUnits } from "@doomarket/shared";
import { prisma, resetDb, testEnv, makeApp, login, newAccount } from "./helpers.js";

describe("anti-sniper", () => {
  beforeEach(resetDb);
  afterAll(() => prisma.$disconnect());

  it("caps buys per wallet in the launch window and detects same-second bundles", async () => {
    const { app } = await makeApp(testEnv({ ANTISNIPER_WINDOW_MINUTES: "5", ANTISNIPER_MAX_BUY_HYPE: "2", BUNDLE_MAX_BUYERS_PER_SECOND: "2" }));
    const creator = await login(app, newAccount());
    const launch = await app.inject({ method: "POST", url: "/launches", headers: { cookie: creator }, payload: { name: "Snipe", ticker: "SNP" } });
    const id = launch.json().id;
    const buy = (cookie: string, hype: string) => app.inject({ method: "POST", url: `/tokens/${id}/trade`, headers: { cookie }, payload: { side: "buy", amount: parseUnits(hype).toString(), minOut: "0" } });

    const a = await login(app, newAccount());
    expect((await buy(a, "1.5")).statusCode).toBe(200);
    const over = await buy(a, "1");
    expect(over.statusCode).toBe(429);
    expect(over.json().error).toBe("ANTI_SNIPER");

    // bundle: two other wallets already bought in this exact second -> a third is blocked
    const b = await prisma.user.create({ data: { address: newAccount().address.toLowerCase() } });
    const c = await prisma.user.create({ data: { address: newAccount().address.toLowerCase() } });
    const d = await login(app, newAccount());
    if (Date.now() % 1000 > 700) await new Promise((r) => setTimeout(r, 1000 - (Date.now() % 1000) + 5));
    for (const u of [b, c]) await prisma.trade.create({ data: { tokenId: id, userId: u.id, side: "buy", hypeAmount: "1", tokenAmount: "1", fee: "0", priceAfter: "1", createdAt: new Date() } });
    const bundled = await buy(d, "0.5");
    expect(bundled.statusCode).toBe(429);
    expect(bundled.json().error).toBe("BUNDLE");
    await app.close();
  });

  it("rejects trades that exceed slippage", async () => {
    const { app } = await makeApp(testEnv());
    const creator = await login(app, newAccount());
    const id = (await app.inject({ method: "POST", url: "/launches", headers: { cookie: creator }, payload: { name: "Slip", ticker: "SLP" } })).json().id;
    const q = (await app.inject({ method: "GET", url: `/tokens/${id}/quote?side=buy&amount=${parseUnits("1")}` })).json();
    const tooHigh = (BigInt(q.out) + 1n).toString();
    const r = await app.inject({ method: "POST", url: `/tokens/${id}/trade`, headers: { cookie: creator }, payload: { side: "buy", amount: parseUnits("1").toString(), minOut: tooHigh } });
    expect(r.statusCode).toBe(409);
    expect(r.json().error).toBe("SLIPPAGE");
    await app.close();
  });
});
