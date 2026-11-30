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
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 border-b border-down/30 bg-down/10 px-4 py-2.5 text-sm text-down">
            <span className="inline-flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4" /> Wrong network — DOOMARKET runs on Elysium.
            </span>
            <button
              onClick={() => switchChain({ chainId: elysium.id })}
              disabled={isPending}
              className="rounded-lg bg-down px-3 py-1 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-60"
            >
              {isPending ? "Switching…" : "Switch to Elysium"}
            </button>
            {error && <span className="w-full text-center text-xs text-down/80 sm:w-auto">{error.message.split("\n")[0]}</span>}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
