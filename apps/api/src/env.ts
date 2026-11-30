import { z } from "zod";
import { DEFAULT_COMPANY_WALLET, ELYSIUM_CHAIN_ID, ELYSIUM_RPC } from "@doomarket/shared";

const bool = z
  .string()
  .optional()
  .transform((v) => v === "true" || v === "1");

const schema = z.object({
  NODE_ENV: z.string().default("development"),
  PORT: z.coerce.number().default(4000),
  HOST: z.string().default("0.0.0.0"),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().optional(),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 chars"),
  MODE: z.enum(["paper", "live"]).default("paper"),
  CHAIN_ID: z.coerce.number().default(ELYSIUM_CHAIN_ID),
  RPC_URLS: z.string().default(ELYSIUM_RPC),
  COMPANY_WALLET_ADDRESS: z.string().regex(/^0x[a-fA-F0-9]{40}$/).default(DEFAULT_COMPANY_WALLET),
  COMPANY_WALLET_PRIVATE_KEY: z.string().optional(),
  USDC_ADDRESS: z.string().regex(/^0x[a-fA-F0-9]{40}$/).optional().or(z.literal("").transform(() => undefined)),
  DEX_ROUTER_ADDRESS: z.string().regex(/^0x[a-fA-F0-9]{40}$/).optional().or(z.literal("").transform(() => undefined)),
  LAUNCH_FEE_HYPE: z.string().default("0.1"),
  TRADE_FEE_BPS: z.coerce.number().int().min(0).max(1000).default(100),
  CREATOR_FEE_BPS: z.coerce.number().int().min(0).max(1000).default(30),
  GRADUATION_MCAP_USD: z.coerce.number().positive().default(69000),
  HYPE_USD_OVERRIDE: z.string().optional(),
  DEPOSIT_CONFIRMATIONS: z.coerce.number().int().min(1).default(3),
  DEPOSIT_START_BLOCK: z.coerce.bigint().optional(),
  MANUAL_REVIEW_THRESHOLD: z.string().default("50"),
  USER_DAILY_WITHDRAW_LIMIT: z.string().default("200"),
  GLOBAL_DAILY_WITHDRAW_LIMIT: z.string().default("5000"),
  ANTISNIPER_WINDOW_MINUTES: z.coerce.number().int().min(0).default(5),
  ANTISNIPER_MAX_BUY_HYPE: z.string().default("5"),
  BUNDLE_MAX_BUYERS_PER_SECOND: z.coerce.number().int().min(1).default(3),
  ADMIN_WALLETS: z.string().default(DEFAULT_COMPANY_WALLET),
  WEB_ORIGIN: z.string().default("http://localhost:3000"),
  COOKIE_SECURE: bool,
  STORAGE_ENDPOINT: z.string().optional(),
  STORAGE_BUCKET: z.string().optional(),
  STORAGE_KEY: z.string().optional(),
  STORAGE_SECRET: z.string().optional(),
  STORAGE_REGION: z.string().default("auto"),
  STORAGE_PUBLIC_URL: z.string().optional(),
  PUBLIC_API_URL: z.string().default("http://localhost:4000"),
  DISABLE_WORKERS: bool,
});

export type Env = z.infer<typeof schema> & { adminWallets: Set<string>; rpcUrls: string[] };

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment: ${msg}`);
  }
  const e = parsed.data;
  if (e.MODE === "live" && !e.COMPANY_WALLET_PRIVATE_KEY) {
    throw new Error("MODE=live requires COMPANY_WALLET_PRIVATE_KEY");
  }
  if (e.CREATOR_FEE_BPS > e.TRADE_FEE_BPS) throw new Error("CREATOR_FEE_BPS must be <= TRADE_FEE_BPS");
  return {
    ...e,
    adminWallets: new Set(e.ADMIN_WALLETS.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)),
    rpcUrls: e.RPC_URLS.split(",").map((s) => s.trim()).filter(Boolean),
  };
}
