import { createPublicClient, createWalletClient, defineChain, fallback, http, type Hex, type PublicClient, type WalletClient, type Account, type Chain, type Transport } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import type { Env } from "../env.js";

export function elysiumChain(env: Env): Chain {
  return defineChain({
    id: env.CHAIN_ID,
    name: "Elysium",
    nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 },
    rpcUrls: { default: { http: env.rpcUrls } },
  });
}

export interface Chainish {
  chain: Chain;
  publicClient: PublicClient<Transport, Chain>;
  wallet?: WalletClient<Transport, Chain, Account>;
  company: `0x${string}`;
}

/** Public client fails over across RPC_URLS. The private key never leaves this module. */
export function createChain(env: Env): Chainish {
  const chain = elysiumChain(env);
  const transport = fallback(env.rpcUrls.map((u) => http(u, { timeout: 15_000, retryCount: 2 })), { rank: false });
  const publicClient = createPublicClient({ chain, transport, pollingInterval: 1_000 }) as PublicClient<Transport, Chain>;
  let wallet: WalletClient<Transport, Chain, Account> | undefined;
  if (env.COMPANY_WALLET_PRIVATE_KEY) {
    const pk = (env.COMPANY_WALLET_PRIVATE_KEY.startsWith("0x") ? env.COMPANY_WALLET_PRIVATE_KEY : `0x${env.COMPANY_WALLET_PRIVATE_KEY}`) as Hex;
    const account = privateKeyToAccount(pk);
    if (account.address.toLowerCase() !== env.COMPANY_WALLET_ADDRESS.toLowerCase()) {
      throw new Error("COMPANY_WALLET_PRIVATE_KEY does not match COMPANY_WALLET_ADDRESS");
    }
    wallet = createWalletClient({ chain, transport, account });
  }
  return { chain, publicClient, wallet, company: env.COMPANY_WALLET_ADDRESS.toLowerCase() as `0x${string}` };
}
