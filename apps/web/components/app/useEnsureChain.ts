"use client";

import { useCallback } from "react";
import { useAccount, useSwitchChain } from "wagmi";
import { elysium } from "@/lib/chain";

/** Make sure the connected wallet is on Elysium before sending/signing. */
export function useEnsureChain(chainId: number = elysium.id) {
  const { chainId: current } = useAccount();
  const { switchChainAsync, isPending } = useSwitchChain();
  const ensure = useCallback(async () => {
    if (current === chainId) return;
    await switchChainAsync({ chainId: chainId as typeof elysium.id });
  }, [current, chainId, switchChainAsync]);
  return { ensure, wrongChain: current !== undefined && current !== chainId, switching: isPending };
}
