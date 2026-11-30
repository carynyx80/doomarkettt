"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import { AlertTriangle, LogIn, Wallet } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { shortAddr } from "@/lib/format";
import { Spinner } from "@/components/ui/Spinner";

/** Compact RainbowKit connect button for the sidebar. */
export function WalletButton({ collapsed }: { collapsed?: boolean }) {
  const { status, signIn } = useAuth();
  return (
    <ConnectButton.Custom>
      {({ account, chain, openConnectModal, openAccountModal, openChainModal, mounted }) => {
        const base = cn(
          "flex h-10 w-full items-center gap-2 rounded-xl text-sm font-semibold transition-colors",
          collapsed ? "justify-center px-0" : "px-3",
        );
        if (!mounted) return <div className={cn(base, "bg-white/5")} aria-hidden="true" />;
        if (!account || !chain) {
          return (
            <button onClick={openConnectModal} className={cn(base, "bg-purple text-white shadow-glow hover:bg-[#6D28D9]")} aria-label="Connect wallet">
              <Wallet className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Connect wallet</span>}
            </button>
          );
        }
        if (chain.unsupported) {
          return (
            <button onClick={openChainModal} className={cn(base, "bg-down/15 text-down ring-1 ring-down/40 hover:bg-down/25")} aria-label="Wrong network">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Wrong network</span>}
            </button>
          );
        }
        if (status === "connected" || status === "signing") {
          return (
            <div className={cn("flex gap-1.5", collapsed && "flex-col")}>
              <button
                onClick={() => signIn().catch(() => undefined)}
                disabled={status === "signing"}
                className={cn(base, "flex-1 bg-purple text-white shadow-glow hover:bg-[#6D28D9] disabled:opacity-70")}
                aria-label="Sign in"
              >
                {status === "signing" ? <Spinner className="h-4 w-4 shrink-0" /> : <LogIn className="h-4 w-4 shrink-0" />}
                {!collapsed && <span>{status === "signing" ? "Check wallet…" : "Sign in"}</span>}
              </button>
              <button onClick={openAccountModal} className={cn(base, "w-10 shrink-0 justify-center bg-white/5 px-0 hover:bg-white/10")} aria-label="Account">
                <span className="h-2 w-2 rounded-full bg-purple-light" />
              </button>
            </div>
          );
        }
        return (
          <button onClick={openAccountModal} className={cn(base, "bg-white/[0.05] hover:bg-white/10")} aria-label={`Account ${account.address}`}>
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-purple-light to-purple text-[10px] font-bold">
              {account.address.slice(2, 4).toUpperCase()}
            </span>
            {!collapsed && <span className="truncate font-mono text-[13px]">{account.ensName ?? shortAddr(account.address)}</span>}
          </button>
        );
      }}
    </ConnectButton.Custom>
  );
}
