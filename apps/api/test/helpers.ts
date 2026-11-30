import { PrismaClient } from "@prisma/client";
import { createSiweMessage } from "viem/siwe";
import { privateKeyToAccount, generatePrivateKey, type PrivateKeyAccount } from "viem/accounts";
import { withdrawTypedData } from "@doomarket/shared";
import { getAddress } from "viem";
import { loadEnv, type Env } from "../src/env.js";
import { buildApp } from "../src/app.js";
import type { Ctx } from "../src/ctx.js";

export const prisma = new PrismaClient();

export async function resetDb() {
  const tables = ["Posting", "JournalEntry", "LedgerAccount", "Trade", "Graduation", "Withdrawal", "Deposit", "Token", "User", "AuthNonce", "ProcessedBlock", "ChainCursor", "Setting"];
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t}"`).join(",")} RESTART IDENTITY CASCADE`);
}

export function testEnv(over: Record<string, string> = {}): Env {
  return loadEnv({
    NODE_ENV: "test",
    DATABASE_URL: process.env.DATABASE_URL,
    JWT_SECRET: "test-secret-test-secret-1234",
    MODE: "paper",
    WEB_ORIGIN: "http://localhost:3000",
    LAUNCH_FEE_HYPE: "0.1",
    ANTISNIPER_WINDOW_MINUTES: "0",
    MANUAL_REVIEW_THRESHOLD: "1000",
    USER_DAILY_WITHDRAW_LIMIT: "1000",
    GLOBAL_DAILY_WITHDRAW_LIMIT: "100000",
    ...over,
  });
}

export async function makeApp(env: Env, overrides: Partial<Ctx> = {}) {
  const built = await buildApp(env, { db: prisma, ...overrides });
  await built.app.ready();
  return built;
}

export type App = Awaited<ReturnType<typeof makeApp>>["app"];

export async function login(app: App, account: PrivateKeyAccount, chainId = 99901) {
  const n = (await app.inject({ method: "GET", url: "/auth/nonce" })).json();
  const message = createSiweMessage({ domain: n.domain, address: account.address, statement: "Sign in to DOOMARKET", uri: "http://localhost:3000", version: "1", chainId, nonce: n.nonce });
  const signature = await account.signMessage({ message });
  const res = await app.inject({ method: "POST", url: "/auth/verify", payload: { message, signature } });
  if (res.statusCode !== 200) throw new Error(`login failed: ${res.body}`);
  const cookie = res.cookies.find((c) => c.name === "doomarket_session")!;
  return `doomarket_session=${cookie.value}`;
}

export async function signWithdraw(account: PrivateKeyAccount, m: { asset: string; amount: bigint; destination: string; nonce: bigint; expiry: number }, chainId = 99901) {
  const td = withdrawTypedData(chainId);
  return account.signTypedData({ ...td, message: { asset: m.asset, amount: m.amount, destination: getAddress(m.destination), nonce: m.nonce, expiry: BigInt(m.expiry) } });
}

export const newAccount = () => privateKeyToAccount(generatePrivateKey());
