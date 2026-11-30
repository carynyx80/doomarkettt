/** Elysium (Kinetiq's Hyperliquid L2) */
export const ELYSIUM_CHAIN_ID = 99901;
export const ELYSIUM_RPC = "https://rpc.elysium.kinetiq.xyz";
export const ELYSIUM_EXPLORER = "https://explorer.elysium.kinetiq.xyz";
export const DEFAULT_COMPANY_WALLET = "0xb6354ACBcEE2C1C671bB9606dbC56DEC9F8f9006" as const;
export const DEAD_ADDRESS = "0x000000000000000000000000000000000000dEaD" as const;

export const WAD = 10n ** 18n;
export const HYPE_DECIMALS = 18;
export const TOKEN_DECIMALS = 18;
export const USDC_DECIMALS = 6;

/** Every launch: 1B supply, 800M sold on the curve, 200M reserved for DEX liquidity. */
export const TOTAL_SUPPLY = 1_000_000_000n * WAD;
export const CURVE_SUPPLY = 800_000_000n * WAD;
export const RESERVE_SUPPLY = 200_000_000n * WAD;

/**
 * Virtual constant-product reserves (pump.fun style).
 * Start: 100 virtual HYPE x 1.073B virtual tokens. Selling the 800M curve tokens
 * moves virtual tokens to 273M, so the curve raises ~293 HYPE when fully sold.
 */
export const CURVE_CONFIG = {
  virtualHype0: 100n * WAD,
  virtualToken0: 1_073_000_000n * WAD,
} as const;

export const BPS = 10_000n;
export const PAPER_STARTING_HYPE = 100n * WAD;

export type Mode = "paper" | "live";
export type Asset = "HYPE" | "USDC" | `TOKEN:${string}`;

export const tokenAsset = (tokenId: string): Asset => `TOKEN:${tokenId}`;
export const isTokenAsset = (a: string): a is `TOKEN:${string}` => a.startsWith("TOKEN:");
