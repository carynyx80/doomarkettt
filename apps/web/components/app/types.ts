import type { TokenStatus, WithdrawalStatus } from "@doomarket/shared";
export type { AppConfig, TokensResponse, PriceTick, Holding, Portfolio, TokensTab } from "@/lib/hooks";

/** Response shapes mirrored from apps/api/src/routes/*.ts */

export interface Quote {
  out: string;
  fee: string;
  spent: string;
  refund: string;
  priceAfter: string;
}

export interface TradeResult {
  side: "buy" | "sell";
  hypeAmount: string;
  tokenAmount: string;
  fee: string;
  refund: string;
  priceAfter: string;
  graduating: boolean;
}

export interface MyTrade {
  id: string;
  tokenId: string;
  ticker: string;
  side: "buy" | "sell";
  hypeAmount: string;
  tokenAmount: string;
  fee: string;
  at: string;
}

export interface MyLaunch {
  id: string;
  name: string;
  ticker: string;
  status: TokenStatus;
  liveAt: string;
}

export interface Me {
  address: string;
  handle: string;
  xHandle: string | null;
  leaderboardOptIn: boolean;
  isAdmin: boolean;
  withdrawNonce: string;
  mode: "paper" | "live";
}

export interface Deposit {
  txHash: string;
  asset: string;
  amount: string;
  status: string;
  blockNumber: string;
  at: string;
}

export interface Withdrawal {
  id: string;
  asset: string;
  amount: string;
  destination: string;
  status: WithdrawalStatus;
  txHash: string | null;
  error: string | null;
  at: string;
}

export type AccountEvent =
  | { type: "trade"; tokenId: string; side: "buy" | "sell"; hypeAmount: string; tokenAmount: string }
  | { type: "deposit"; asset: string; amount: string; txHash: string }
  | { type: "withdrawal"; id: string; status: WithdrawalStatus; [k: string]: unknown };

export interface Leaderboard {
  traders: { rank: number; handle: string; volumeHype: string; trades: number }[];
  creators: { rank: number; handle: string; volumeHype: string; launches: number }[];
}

export interface RuntimeSettings {
  pauseLaunches: boolean;
  pauseTrading: boolean;
  pauseWithdrawals: boolean;
  tradeFeeBps: number;
  creatorFeeBps: number;
  launchFeeHype: string;
  manualReviewThreshold: string;
  userDailyWithdrawLimit: string;
  globalDailyWithdrawLimit: string;
  antiSniperWindowMinutes: number;
  antiSniperMaxBuyHype: string;
  reconciliationPaused?: boolean;
  lastReconciliation?: { at: string; ok: boolean; details: unknown };
}

export interface ReconcileResult {
  ok: boolean;
  at: string;
  mode: string;
  ledgerBalanced: boolean;
  assets: { asset: string; liabilities: string; onchain: string | null; ok: boolean }[];
}

export interface AdminOverview {
  mode: "paper" | "live";
  settings: RuntimeSettings;
  companyWallet: string;
  companyBalanceHype: string | null;
  liabilitiesHype: string;
  platformFees: { asset: string; amount: string }[];
  reviewQueue: { id: string; address: string; asset: string; amount: string; destination: string; at: string }[];
  graduations: {
    tokenId: string;
    name: string;
    ticker: string;
    step: string;
    attempts: number;
    lastError: string | null;
    tokenAddress: string | null;
    pairAddress: string | null;
    txs: { deploy: string | null; approve: string | null; liquidity: string | null; burnLp: string | null; burnUnsold: string | null };
  }[];
  users: number;
  tokens: { id: string; name: string; ticker: string; hidden: boolean; status: TokenStatus; createdAt: string }[];
}

export const assetDecimals = (asset: string) => (asset === "USDC" ? 6 : 18);
export const assetLabel = (asset: string, tickers?: Map<string, string>) =>
  asset.startsWith("TOKEN:") ? `$${tickers?.get(asset.slice(6)) ?? asset.slice(6, 12)}` : asset;
