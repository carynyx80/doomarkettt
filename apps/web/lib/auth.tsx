"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAccount, useAccountEffect, useSignMessage } from "wagmi";
import { createSiweMessage } from "viem/siwe";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./api";

/** Shape of GET /me */
export interface Me {
  address: string;
  handle: string;
  xHandle: string | null;
  leaderboardOptIn: boolean;
  isAdmin: boolean;
  withdrawNonce: string;
  mode: "paper" | "live";
}

export type AuthStatus = "disconnected" | "connected" | "signing" | "authed";

export interface AuthState {
  address?: string;
  me: Me | null;
  isAdmin: boolean;
  status: AuthStatus;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  refresh(): Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

const same = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

export function AuthProvider({ children }: { children: ReactNode }) {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const qc = useQueryClient();
  const [me, setMe] = useState<Me | null>(null);
  const [checked, setChecked] = useState(false); // initial /me restore finished
  const [signing, setSigning] = useState(false);
  const inflight = useRef<Promise<void> | null>(null);
  const prompted = useRef<Set<string>>(new Set());

  const refresh = useCallback(async () => {
    try {
      const m = await api<Me>("/me");
      setMe(m);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) setMe(null);
      // network errors: keep whatever we had
    } finally {
      setChecked(true);
    }
  }, []);

  // Restore an existing session cookie on load.
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const signOut = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {
      /* ignore */
    }
    setMe(null);
    qc.removeQueries({ queryKey: ["portfolio"] });
    qc.removeQueries({ queryKey: ["me"] });
  }, [qc]);

  const signIn = useCallback(async () => {
    if (inflight.current) return inflight.current;
    if (!address) throw new Error("Connect a wallet first");
    const run = (async () => {
      setSigning(true);
      try {
        const { nonce, domain, chainId } = await api<{ nonce: string; domain: string; chainId: number }>("/auth/nonce");
        const message = createSiweMessage({
          address: address as `0x${string}`,
          chainId,
          domain,
          nonce,
          uri: window.location.origin,
          version: "1",
          statement: "Sign in to DOOMARKET. This request will not trigger a transaction or cost any gas.",
          issuedAt: new Date(),
        });
        const signature = await signMessageAsync({ message });
        await api("/auth/verify", { json: { message, signature } });
        await refresh();
        await qc.invalidateQueries();
      } finally {
        setSigning(false);
        inflight.current = null;
      }
    })();
    inflight.current = run;
    return run;
  }, [address, signMessageAsync, refresh, qc]);

  // Explicit wallet disconnect -> drop the server session too.
  useAccountEffect({
    onDisconnect() {
      void signOut();
    },
  });

  // Address switched while a session for a different wallet exists -> clear it.
  useEffect(() => {
    if (!checked || !address || !me) return;
    if (!same(me.address, address)) void signOut();
  }, [address, me, checked, signOut]);

  // Auto-prompt sign-in once per connected address.
  useEffect(() => {
    if (!checked || !isConnected || !address) return;
    if (me && same(me.address, address)) return;
    const key = address.toLowerCase();
    if (prompted.current.has(key)) return;
    prompted.current.add(key);
    signIn().catch(() => {
      /* user rejected or failed; they can retry via signIn() */
    });
  }, [checked, isConnected, address, me, signIn]);

  const authed = !!me && isConnected && same(me.address, address);
  const status: AuthStatus = !isConnected ? "disconnected" : signing ? "signing" : authed ? "authed" : "connected";

  const value = useMemo<AuthState>(
    () => ({ address, me: authed ? me : null, isAdmin: authed && !!me?.isAdmin, status, signIn, signOut, refresh }),
    [address, me, authed, status, signIn, signOut, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
