import { defineChain } from "viem";
import { DEFAULT_COMPANY_WALLET, ELYSIUM_CHAIN_ID, ELYSIUM_EXPLORER, ELYSIUM_RPC } from "@doomarket/shared";

const RPC = process.env.NEXT_PUBLIC_RPC_URL || ELYSIUM_RPC;
const EXPLORER = (process.env.NEXT_PUBLIC_EXPLORER_URL || ELYSIUM_EXPLORER).replace(/\/$/, "");

export const elysium = defineChain({
  id: ELYSIUM_CHAIN_ID,
  name: "Elysium",
  nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
  blockExplorers: { default: { name: "Elysium Explorer", url: EXPLORER } },
});

export const COMPANY_WALLET = (process.env.NEXT_PUBLIC_COMPANY_WALLET || DEFAULT_COMPANY_WALLET) as `0x${string}`;

export const explorerTx = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const explorerAddr = (addr: string) => `${EXPLORER}/address/${addr}`;
