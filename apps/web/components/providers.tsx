"use client";

import "@rainbow-me/rainbowkit/styles.css";
import { RainbowKitProvider, darkTheme } from "@rainbow-me/rainbowkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { WagmiProvider } from "wagmi";
import { ApiError } from "@/lib/api";
import { AuthProvider } from "@/lib/auth";
import { elysium } from "@/lib/chain";
import { wagmiConfig } from "@/lib/wagmi";

const theme = darkTheme({ accentColor: "#7C3AED", accentColorForeground: "white", borderRadius: "large", overlayBlur: "small" });
theme.colors.modalBackground = "#141217";
theme.fonts.body = "var(--font-ui), system-ui, sans-serif";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 10_000,
            refetchOnWindowFocus: false,
            retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
          },
        },
      }),
  );
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider theme={theme} initialChain={elysium} modalSize="compact" appInfo={{ appName: "DOOMARKET" }}>
          <AuthProvider>{children}</AuthProvider>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
