import { z } from "zod";

export const amountStr = z.string().regex(/^\d+(\.\d{1,18})?$/, "decimal amount");
export const weiStr = z.string().regex(/^\d{1,78}$/, "integer wei amount");
export const address = z.string().regex(/^0x[a-fA-F0-9]{40}$/, "address");
export const slippageBps = z.coerce.number().int().min(0).max(5000);

export const siweVerifyBody = z.object({ message: z.string().min(10).max(4000), signature: z.string().regex(/^0x[0-9a-fA-F]+$/) });

export const socialsSchema = z
  .object({
    x: z.string().max(100).optional(),
    telegram: z.string().max(200).optional(),
    website: z.string().url().max(200).optional(),
  })
  .default({});

export const launchBody = z.object({
  name: z.string().trim().min(1).max(32),
  ticker: z
    .string()
    .trim()
    .min(1)
    .max(10)
    .regex(/^[A-Za-z0-9]+$/),
  description: z.string().max(500).default(""),
  imageUrl: z.string().url().max(500).optional(),
  socials: socialsSchema,
  devBuyHype: amountStr.optional(),
  stealthAt: z.coerce.date().optional(),
  showCreatorX: z.boolean().default(false),
});
export type LaunchBody = z.infer<typeof launchBody>;

export const tradeBody = z.object({
  side: z.enum(["buy", "sell"]),
  /** buy: HYPE in (wei); sell: tokens in (wei) */
  amount: weiStr,
  /** minimum output in wei (tokens for buy, HYPE for sell) */
  minOut: weiStr,
});
export type TradeBody = z.infer<typeof tradeBody>;

export const quoteQuery = z.object({ side: z.enum(["buy", "sell"]), amount: weiStr });

export const withdrawAssets = z.union([z.literal("HYPE"), z.literal("USDC"), z.string().regex(/^TOKEN:[a-z0-9]{8,40}$/)]);

export const withdrawBody = z.object({
  asset: withdrawAssets,
  amount: weiStr,
  destination: address,
  nonce: weiStr,
  expiry: z.coerce.number().int().positive(),
  signature: z.string().regex(/^0x[0-9a-fA-F]+$/),
});
export type WithdrawBody = z.infer<typeof withdrawBody>;

export const profileBody = z.object({
  xHandle: z.string().regex(/^@?[A-Za-z0-9_]{1,15}$/).nullable().optional(),
  leaderboardOptIn: z.boolean().optional(),
});

export const adminSettingsBody = z
  .object({
    pauseLaunches: z.boolean(),
    pauseTrading: z.boolean(),
    pauseWithdrawals: z.boolean(),
    tradeFeeBps: z.number().int().min(0).max(1000),
    creatorFeeBps: z.number().int().min(0).max(1000),
    launchFeeHype: amountStr,
    manualReviewThreshold: amountStr,
    userDailyWithdrawLimit: amountStr,
    globalDailyWithdrawLimit: amountStr,
    antiSniperWindowMinutes: z.number().int().min(0).max(1440),
    antiSniperMaxBuyHype: amountStr,
  })
  .partial();

/** EIP-712 typed data for withdrawals; shared by web (signing) and api (verifying). */
export const withdrawTypedData = (chainId: number) =>
  ({
    domain: { name: "DOOMARKET", version: "1", chainId },
    types: {
      Withdraw: [
        { name: "asset", type: "string" },
        { name: "amount", type: "uint256" },
        { name: "destination", type: "address" },
        { name: "nonce", type: "uint256" },
        { name: "expiry", type: "uint256" },
      ],
    },
    primaryType: "Withdraw",
  }) as const;
