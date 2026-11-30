"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import { useEffect, useState } from "react";
import { useAccount, useSwitchChain } from "wagmi";
import { elysium } from "@/lib/chain";

/** Shown when a wallet is connected to anything other than Elysium (99901). */
export function WrongNetworkBanner() {
  const { isConnected, chainId } = useAccount();
  const { switchChain, isPending, error } = useSwitchChain();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const wrong = mounted && isConnected && chainId !== elysium.id;

  return (
    <AnimatePresence initial={false}>
      {wrong && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="overflow-hidden"
          role="alert"
        >
          <div className="border-b border-down/30 bg-down/10 px-[var(--app-gutter,1rem)] py-2 text-sm text-down">
            <div className="mx-auto flex max-w-[1280px] items-center gap-3">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="min-w-0 flex-1 font-semibold leading-snug">
                Wrong network<span className="hidden sm:inline"> — DOOMARKET runs on Elysium.</span>
                <span className="sm:hidden font-normal text-down/80"> · switch to Elysium</span>
                {error && <span className="block truncate text-xs font-normal text-down/80">{error.message.split("\n")[0]}</span>}
              </p>
              <button
                type="button"
                onClick={() => switchChain({ chainId: elysium.id })}
                disabled={isPending}
                className="relative shrink-0 rounded-lg bg-down px-3 py-1.5 text-xs font-bold text-white outline-none before:absolute before:-inset-x-1 before:-inset-y-2 before:content-[''] hover:bg-red-500 focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-60"
              >
                {isPending ? "Switching…" : <><span className="sm:hidden">Switch</span><span className="hidden sm:inline">Switch to Elysium</span></>}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
