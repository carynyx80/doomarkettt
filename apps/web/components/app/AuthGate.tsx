"use client";

import type { ReactNode } from "react";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import { KeyRound, Loader2, Wallet } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { cn } from "./util";

/** Connect / sign-in call-to-action button driven by useAuth().status. */
export function SignInButton({ className, full }: { className?: string; full?: boolean }) {
  const { status, signIn } = useAuth();
  const { openConnectModal } = useConnectModal();
  const base = cn(
    "inline-flex items-center justify-center gap-2 rounded-xl bg-purple px-4 py-2.5 text-sm font-medium text-white shadow-glow transition hover:bg-purple-dark disabled:opacity-60",
    full && "w-full",
    className,
  );
  if (status === "disconnected")
    return (
      <button type="button" className={base} onClick={() => openConnectModal?.()}>
        <Wallet className="h-4 w-4" /> Connect wallet
      </button>
    );
  if (status === "signing")
    return (
      <button type="button" className={base} disabled>
        <Loader2 className="h-4 w-4 animate-spin" /> Check your wallet…
      </button>
    );
  return (
    <button type="button" className={base} onClick={() => signIn().catch(() => undefined)}>
      <KeyRound className="h-4 w-4" /> Sign in
    </button>
  );
}

/** Renders children only when signed in; otherwise a sealed CTA card. */
export function AuthGate({ children, title = "Sign in to decrypt", body }: { children: ReactNode; title?: string; body?: ReactNode }) {
  const { status } = useAuth();
  if (status === "authed") return <>{children}</>;
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-ink-800 px-6 py-14 text-center">
      <div className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-48 w-72 rounded-full bg-purple/20 blur-3xl" />
      <div className="relative mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-purple/40 bg-purple/15">
        <KeyRound className="h-5 w-5 text-purple-light" />
      </div>
      <p className="relative font-display text-xl font-semibold text-white">{title}</p>
      <p className="relative mx-auto mt-1.5 max-w-sm text-sm text-white/50">
        {body ?? "Your balances, positions and history are only visible to you. Sign a message with your wallet to unlock them. No gas."}
      </p>
      <div className="relative mt-6">
        <SignInButton />
      </div>
    </div>
  );
}
