"use client";

import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef, useState, type ComponentType } from "react";
import { cn } from "@/lib/cn";
import { GraduationVisual, HiddenBuyersVisual, StealthLaunchVisual, WithdrawVisual, ZeroSnipersVisual } from "./FeatureVisuals";

const FEATURES: { title: string; body: string; Visual: ComponentType }[] = [
  { title: "Hidden buyers", body: "Wallets and sizes never touch the public feed. Everyone sees that a trade happened, nobody sees who or how much.", Visual: HiddenBuyersVisual },
  { title: "Zero snipers", body: "No mempool to watch, no wallets to track, and capped buys in the opening window. Bots have nothing to aim at.", Visual: ZeroSnipersVisual },
  { title: "Stealth launch", body: "Schedule a launch and keep it invisible until the moment it goes live. No pre-launch leaks, no insiders camping the contract.", Visual: StealthLaunchVisual },
  { title: "Withdraw to any wallet", body: "Deposit from one wallet, withdraw to another. Your trading history doesn't follow you around on-chain.", Visual: WithdrawVisual },
  { title: "Auto-graduation to DEX", body: "Hit the target and the token deploys and pairs on a DEX automatically. Liquidity seeded, contract public, holders keep their bags.", Visual: GraduationVisual },
];

/** Desktop (lg+): sticky scroll-pinned story. Phones/tablets: stacked cards. */
export function FeatureStory() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [active, setActive] = useState(0);
  const barHeight = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const i = Math.min(FEATURES.length - 1, Math.max(0, Math.floor(v * FEATURES.length)));
    setActive((prev) => (prev === i ? prev : i));
  });
  const { Visual } = FEATURES[active];

  return (
    <section className="relative z-10 bg-paper-off">
      <div className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 sm:pt-24 lg:pt-28">
        <div className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-purple">Why DOOMARKET</div>
        <h2 className="max-w-3xl font-display text-3xl font-black leading-[1.02] tracking-tight sm:text-5xl">Built so nobody can trade against you.</h2>
      </div>

      {/* phones + tablets: stacked cards */}
      <div className="mx-auto grid max-w-6xl gap-4 px-4 pb-16 pt-8 sm:grid-cols-2 sm:gap-5 sm:px-6 sm:pb-24 sm:pt-10 lg:hidden">
        {FEATURES.map((f) => (
          <article key={f.title} className="overflow-hidden rounded-[1.75rem] border border-black/[0.06] bg-white sm:last:col-span-2">
            <div className="h-56 sm:h-60">
              <f.Visual />
            </div>
            <div className="p-5 sm:p-6">
              <h3 className="font-display text-xl font-black leading-tight">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-black/60">{f.body}</p>
            </div>
          </article>
        ))}
      </div>

      {/* desktop (lg+): scroll-pinned story */}
      <div ref={ref} className="relative hidden lg:block" style={{ height: `${FEATURES.length * 85}vh` }}>
        <div className="sticky top-0 flex h-[100svh] items-center">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-[1fr_1.1fr] items-center gap-12 px-6">
            <div className="flex gap-6">
              <div className="relative w-[3px] shrink-0 rounded-full bg-black/[0.08]">
                <motion.div className="absolute left-0 top-0 w-full rounded-full bg-purple shadow-glow" style={{ height: barHeight }} />
              </div>
              <ol className="flex flex-col gap-7">
                {FEATURES.map((f, i) => (
                  <li key={f.title} className={cn("transition-all duration-500", i === active ? "opacity-100" : "opacity-30")}>
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono text-xs text-purple">{String(i + 1).padStart(2, "0")}</span>
                      <h3 className="font-display text-2xl font-black tracking-tight lg:text-3xl">{f.title}</h3>
                    </div>
                    <motion.div
                      initial={false}
                      animate={{ height: i === active ? "auto" : 0, opacity: i === active ? 1 : 0 }}
                      transition={{ duration: reduce ? 0 : 0.35 }}
                      className="overflow-hidden"
                    >
                      <p className="mt-2 max-w-md pl-8 text-base leading-relaxed text-black/60">{f.body}</p>
                    </motion.div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="relative aspect-square max-h-[70svh] w-full">
              <div className="absolute -inset-6 rounded-[3rem] bg-purple/20 blur-3xl" aria-hidden="true" />
              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  className="relative h-full w-full"
                  initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 20 }}
                  animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -20 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Visual />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
