export type TokenStatus = "STEALTH" | "LIVE" | "GRADUATING" | "GRADUATED";

/** Public token view. Contains NO wallet, size or balance of any user. */
export interface PublicToken {
  id: string;
  name: string;
  ticker: string;
  description: string;
  imageUrl: string | null;
  socials: { x?: string; telegram?: string; website?: string };
  creator: string; // "Shade #0193" or "@handle" if opted in
  status: TokenStatus;
  priceHype: string; // wei per whole token
  mcapHype: string; // wei
  mcapUsd: string | null; // 1e18 scaled
  progressBps: number;
  volume24hHype: string;
  volumeHype: string;
  holderCount: number;
  createdAt: string;
  liveAt: string;
  contractAddress: string | null;
  poolAddress: string | null;
  change24hBps: number;
}

export interface FeedItem {
  tokenId: string;
  ticker: string;
  side: "buy" | "sell";
  at: string;
}

export interface Candle {
  time: number; // unix seconds
  open: string;
  high: string;
  low: string;
  close: string;
}

export interface PublicStats {
  tokensLaunched: number;
  volume24hHype: string;
  graduated: number;
  hypeUsd: string | null;
  mode: "paper" | "live";
}

export type WithdrawalStatus = "PENDING" | "REVIEW" | "APPROVED" | "BROADCAST" | "CONFIRMED" | "FAILED" | "REJECTED";
