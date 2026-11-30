"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import { AlertTriangle, LogIn, Wallet } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { fmtHype, shortAddr } from "@/lib/format";
import { usePortfolio } from "@/lib/hooks";
import { Spinner } from "@/components/ui/Spinner";

function Avatar({ address, className }: { address: string; className?: string }) {
  return (
    <span
      className={cn(
        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-purple-light to-purple text-[10px] font-bold text-white",
        className,
      )}
      aria-hidden="true"
    >
      {address.slice(2, 4).toUpperCase()}
    </span>
  );
}

/**
 * Compact pill for the mobile top bar. 36px tall visually, with an invisible
 * 44px hit area (before: pseudo) so it meets touch-target guidance.
 */
function CompactWalletButton() {
  const { status, signIn } = useAuth();
  const { data: portfolio } = usePortfolio();
  return (
    <ConnectButton.Custom>
      {({ account, chain, openConnectModal, openAccountModal, openChainModal, mounted }) => {
        const base = cn(
          "relative inline-flex h-9 max-w-[52vw] items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold outline-none transition-colors",
          "before:absolute before:-inset-1 before:content-['']",
          "focus-visible:ring-2 focus-visible:ring-purple-light active:scale-[0.97]",
        );
        if (!mounted) return <span className={cn(base, "w-24 bg-white/5")} aria-hidden="true" />;
        if (!account || !chain) {
          return (
            <button type="button" onClick={openConnectModal} className={cn(base, "bg-purple text-white shadow-glow hover:bg-[#6D28D9]")} aria-label="Connect wallet">
              <Wallet className="h-4 w-4 shrink-0" />
              <span>Connect</span>
            </button>
          );
        }
        if (chain.unsupported) {
          return (
            <button type="button" onClick={openChainModal} className={cn(base, "bg-down/15 text-down ring-1 ring-down/40 hover:bg-down/25")} aria-label="Wrong network, switch">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">Wrong network</span>
            </button>
          );
        }
        if (status === "connected" || status === "signing") {
          const signing = status === "signing";
          return (
            <button
              type="button"
              onClick={() => signIn().catch(() => undefined)}
              disabled={signing}
              className={cn(base, "bg-purple text-white shadow-glow hover:bg-[#6D28D9] disabled:opacity-70")}
              aria-label="Sign in"
            >
              {signing ? <Spinner className="h-4 w-4 shrink-0" /> : <LogIn className="h-4 w-4 shrink-0" />}
              <span className="whitespace-nowrap">{signing ? "Check wallet…" : "Sign in"}</span>
            </button>
          );
        }
        return (
          <button
            type="button"
            onClick={openAccountModal}
            className={cn(base, "bg-white/[0.06] pl-1.5 ring-1 ring-white/10 hover:bg-white/10")}
            aria-label={`Account ${account.address}`}
          >
            <Avatar address={account.address} />
            {portfolio ? (
              <span className="truncate font-mono text-[12px] tabular text-white">
                {fmtHype(portfolio.balances.HYPE, 2)}
                <span className="ml-1 text-white/45">HYPE</span>
              </span>
            ) : (
              <span className="truncate font-mono text-[12px]">{account.ensName ?? shortAddr(account.address, 3)}</span>
            )}
          </button>
        );
      }}
    </ConnectButton.Custom>
  );
}

/**
 * RainbowKit connect button.
 * - default ("sidebar"): full-width row for the sidebar / drawer (`collapsed` shows icon only).
 * - "compact": pill for the mobile top bar (Connect / Sign in / balance / Wrong network).
 */
export function WalletButton({ collapsed, variant = "sidebar" }: { collapsed?: boolean; variant?: "sidebar" | "compact" }) {
  const { status, signIn } = useAuth();
  if (variant === "compact") return <CompactWalletButton />;
  return (
    <ConnectButton.Custom>
      {({ account, chain, openConnectModal, openAccountModal, openChainModal, mounted }) => {
        const base = cn(
          "flex h-10 w-full items-center gap-2 rounded-xl text-sm font-semibold outline-none transition-colors",
          "focus-visible:ring-2 focus-visible:ring-purple-light",
          collapsed ? "justify-center px-0" : "px-3",
        );
        if (!mounted) return <div className={cn(base, "bg-white/5")} aria-hidden="true" />;
        if (!account || !chain) {
          return (
            <button type="button" onClick={openConnectModal} className={cn(base, "bg-purple text-white shadow-glow hover:bg-[#6D28D9]")} aria-label="Connect wallet">
              <Wallet className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Connect wallet</span>}
            </button>
          );
        }
        if (chain.unsupported) {
          return (
            <button type="button" onClick={openChainModal} className={cn(base, "bg-down/15 text-down ring-1 ring-down/40 hover:bg-down/25")} aria-label="Wrong network">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Wrong network</span>}
            </button>
          );
        }
        if (status === "connected" || status === "signing") {
          return (
            <div className={cn("flex gap-1.5", collapsed && "flex-col")}>
              <button
                type="button"
                onClick={() => signIn().catch(() => undefined)}
                disabled={status === "signing"}
                className={cn(base, "flex-1 bg-purple text-white shadow-glow hover:bg-[#6D28D9] disabled:opacity-70")}
                aria-label="Sign in"
              >
                {status === "signing" ? <Spinner className="h-4 w-4 shrink-0" /> : <LogIn className="h-4 w-4 shrink-0" />}
                {!collapsed && <span>{status === "signing" ? "Check wallet…" : "Sign in"}</span>}
              </button>
              <button type="button" onClick={openAccountModal} className={cn(base, "w-10 shrink-0 justify-center bg-white/5 px-0 hover:bg-white/10")} aria-label="Account">
                <Avatar address={account.address} className="h-5 w-5 text-[9px]" />
              </button>
            </div>
          );
        }
        return (
          <button type="button" onClick={openAccountModal} className={cn(base, "bg-white/[0.05] hover:bg-white/10")} aria-label={`Account ${account.address}`}>
            <Avatar address={account.address} />
            {!collapsed && <span className="truncate font-mono text-[13px]">{account.ensName ?? shortAddr(account.address)}</span>}
          </button>
        );
      }}
    </ConnectButton.Custom>
  );
}
