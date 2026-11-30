import { connectorsForWallets } from "@rainbow-me/rainbowkit";
import { coinbaseWallet, metaMaskWallet, rabbyWallet, walletConnectWallet } from "@rainbow-me/rainbowkit/wallets";
import { createConfig, http } from "wagmi";
import { elysium } from "./chain";

// WalletConnect requires a project id; a placeholder keeps the build working without one.
const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "00000000000000000000000000000000";

// Connectors are browser-only: WalletConnect touches indexedDB on init, so skip them during SSR/prerender.
const connectors =
  typeof window === "undefined"
    ? []
    : connectorsForWallets([{ groupName: "Wallets", wallets: [metaMaskWallet, rabbyWallet, coinbaseWallet, walletConnectWallet] }], {
        appName: "DOOMARKET",
        projectId,
      });

export const wagmiConfig = createConfig({
  connectors,
  chains: [elysium],
  transports: { [elysium.id]: http() },
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
