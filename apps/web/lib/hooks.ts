"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { PublicStats, PublicToken, TokenStatus } from "@doomarket/shared";
import { api } from "./api";
import { useAuth } from "./auth";
import { useChannel } from "./ws";

export type TokensTab = "trending" | "new" | "graduating" | "graduated";

export interface AppConfig {
  mode: "paper" | "live";
  chainId: number;
  companyWallet: string;
  usdcAddress: string | null;
  launchFeeHype: string; // decimal string, e.g. "0.5"
  tradeFeeBps: number;
  creatorFeeBps: number;
  graduationMcapUsd: number | string;
  depositConfirmations: number;
  antiSniperWindowMinutes: number;
  antiSniperMaxBuyHype: string;
  paused: { launches: boolean; trading: boolean; withdrawals: boolean };
}

export interface TokensResponse {
  tokens: PublicToken[];
  hypeUsd: string | null;
}

export interface Holding {
  tokenId: string;
  name: string;
  ticker: string;
  imageUrl: string | null;
  status: TokenStatus;
  balance: string;
  priceHype: string;
  valueHype: string;
  costHype: string;
  proceedsHype: string;
  pnlHype: string;
  contractAddress: string | null;
}

export interface Portfolio {
  balances: { HYPE: string; USDC: string };
  pendingWithdrawals: Record<string, string>;
  holdings: Holding[];
}

/** Shape of a "prices" websocket tick (no volume — fetched via REST). */
export interface PriceTick {
  id: string;
  priceHype: string;
  mcapHype: string;
  progressBps: number;
  holderCount: number;
  status: TokenStatus;
}

export const qk = {
  config: ["config"] as const,
  stats: ["stats"] as const,
  tokens: (tab: TokensTab, q?: string) => ["tokens", tab, q ?? ""] as const,
  token: (id: string) => ["token", id] as const,
  portfolio: ["portfolio"] as const,
};

export function useConfig() {
  return useQuery({ queryKey: qk.config, queryFn: () => api<AppConfig>("/config"), staleTime: 60_000 });
}

export function useStats() {
  return useQuery({ queryKey: qk.stats, queryFn: () => api<PublicStats>("/stats"), refetchInterval: 30_000 });
}

export function useTokens(tab: TokensTab = "trending", q?: string) {
  const query = q?.trim() || undefined;
  return useQuery({
    queryKey: qk.tokens(tab, query),
    queryFn: () => api<TokensResponse>(`/tokens?tab=${tab}${query ? `&q=${encodeURIComponent(query)}` : ""}`),
    refetchInterval: 15_000,
    placeholderData: (prev) => prev,
  });
}

export function useToken(id: string | undefined) {
  return useQuery({
    queryKey: qk.token(id ?? ""),
    queryFn: () => api<PublicToken>(`/tokens/${encodeURIComponent(id!)}`),
    enabled: !!id,
    refetchInterval: 15_000,
  });
}

export function usePortfolio() {
  const { status } = useAuth();
  return useQuery({
    queryKey: qk.portfolio,
    queryFn: () => api<Portfolio>("/portfolio"),
    enabled: status === "authed",
    refetchInterval: 20_000,
  });
}

/**
 * Merge live "prices" ticks into every cached tokens list and token detail.
 * Only the tick fields are merged; volume comes from the periodic REST refetch.
 */
export function useLivePrices(): void {
  const qc = useQueryClient();
  useChannel<PriceTick>("prices", (tick) => {
    if (!tick?.id) return;
    const patch = (t: PublicToken): PublicToken =>
      t.id !== tick.id
        ? t
        : {
            ...t,
            priceHype: tick.priceHype ?? t.priceHype,
            mcapHype: tick.mcapHype ?? t.mcapHype,
            progressBps: typeof tick.progressBps === "number" ? tick.progressBps : t.progressBps,
            holderCount: typeof tick.holderCount === "number" ? tick.holderCount : t.holderCount,
            status: tick.status ?? t.status,
          };
    qc.setQueriesData<TokensResponse>({ queryKey: ["tokens"] }, (old) =>
      old?.tokens?.some((t) => t.id === tick.id) ? { ...old, tokens: old.tokens.map(patch) } : old,
    );
    qc.setQueryData<PublicToken>(qk.token(tick.id), (old) => (old ? patch(old) : old));
  });
}
