"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Crosshair, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { Redacted } from "@/components/ui/Redacted";
import { fakeAddr, rng, short } from "./fake";

const frame = "relative flex h-full w-full items-center justify-center overflow-hidden rounded-[2rem] bg-ink p-6 text-white";

export function HiddenBuyersVisual() {
  const reduce = useReducedMotion();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setTick((t) => t + 1), 1400);
    return () => clearInterval(id);
  }, [reduce]);
  const rows = Array.from({ length: 5 }, (_, i) => (tick + i) % 7);
  return (
    <div className={frame}>
      <div className="w-full max-w-sm space-y-2">
        {rows.map((n, i) => (
          <motion.div
            key={`${n}-${tick}-${i}`}
            initial={reduce || i > 0 ? false : { opacity: 0, y: -12 }}
            animate={{ opacity: 1 - i * 0.15, y: 0 }}
            className="flex items-center justify-between rounded-xl bg-white/[0.05] px-4 py-3 font-mono text-xs"
          >
            <span className={n % 3 === 0 ? "text-down" : "text-up"}>{n % 3 === 0 ? "SELL" : "BUY"}</span>
            <Redacted value="0x0000…0000" />
            <Redacted value="00.00" className="text-purple-light" />
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export function ZeroSnipersVisual() {
  const reduce = useReducedMotion();
  return (
    <div className={frame}>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(124,58,237,0.25),transparent_60%)]" />
      <motion.div
        className="relative flex h-44 w-44 items-center justify-center rounded-full border border-purple/40"
        animate={reduce ? undefined : { scale: [1, 1.06, 1] }}
        transition={{ duration: 2.4, repeat: Infinity }}
      >
        <div className="absolute inset-4 rounded-full border border-dashed border-purple/30" />
        <motion.div
          animate={reduce ? undefined : { x: [-30, 34, -18, 26, -30], y: [-20, 12, 30, -26, -20] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          className="text-down"
        >
          <Crosshair className="h-10 w-10" />
        </motion.div>
      </motion.div>
      <div className="absolute bottom-6 left-0 right-0 text-center font-mono text-xs uppercase tracking-[0.3em] text-white/50">No target found</div>
    </div>
  );
}

export function StealthLaunchVisual() {
  const reduce = useReducedMotion();
  const [s, setS] = useState(9);
  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setS((v) => (v <= 0 ? 9 : v - 1)), 700);
    return () => clearInterval(id);
  }, [reduce]);
  const live = s === 0;
  return (
    <div className={frame}>
      <div className="flex flex-col items-center gap-5">
        <div className="relative h-36 w-36">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
            <circle cx="50" cy="50" r="44" stroke="rgba(255,255,255,0.08)" strokeWidth="6" fill="none" />
            <motion.circle
              cx="50"
              cy="50"
              r="44"
              stroke="#7C3AED"
              strokeWidth="6"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={276.5}
              animate={{ strokeDashoffset: 276.5 * (s / 9) }}
              transition={{ duration: reduce ? 0 : 0.6 }}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center font-display text-3xl font-black tabular">{live ? "LIVE" : `0:0${s}`}</div>
        </div>
        <div className="rounded-full bg-white/[0.06] px-4 py-2 font-mono text-sm">
          <Redacted value="$NOIR" reveal={live || !!reduce} />
        </div>
      </div>
    </div>
  );
}

export function WithdrawVisual() {
  const reduce = useReducedMotion();
  const r = rng(99);
  const wallets = [short(fakeAddr(r)), short(fakeAddr(r)), short(fakeAddr(r))];
  return (
    <div className={frame}>
      <div className="flex w-full max-w-sm items-center justify-between gap-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-purple shadow-glow-lg">
          <span className="font-display text-xs font-black">VAULT</span>
        </div>
        <div className="flex flex-1 flex-col gap-4">
          {wallets.map((w, i) => (
            <div key={w} className="relative flex items-center gap-2">
              <div className="relative h-px flex-1 overflow-hidden bg-white/10">
                {!reduce && (
                  <motion.span
                    className="absolute top-0 h-px w-8 bg-purple-light shadow-[0_0_8px_#A78BFA]"
                    animate={{ left: ["-20%", "110%"] }}
                    transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.45, ease: "easeInOut" }}
                  />
                )}
              </div>
              <span className="flex items-center gap-1.5 rounded-lg bg-white/[0.06] px-2 py-1 font-mono text-[11px]">
                <Wallet className="h-3 w-3 text-purple-light" />
                {w}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function GraduationVisual() {
  const reduce = useReducedMotion();
  return (
    <div className={frame}>
      <div className="w-full max-w-sm">
        <div className="mb-2 flex justify-between font-mono text-xs text-white/50">
          <span>Bonding curve</span>
          <span>→ DEX</span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-white/[0.08]">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-purple to-purple-light shadow-[0_0_16px_rgba(124,58,237,0.8)]"
            initial={{ width: reduce ? "100%" : "8%" }}
            animate={{ width: "100%" }}
            transition={reduce ? { duration: 0 } : { duration: 3, repeat: Infinity, repeatDelay: 1.2, ease: "easeInOut" }}
          />
        </div>
        <motion.div
          className="mx-auto mt-8 w-fit rounded-2xl border border-up/40 bg-up/10 px-5 py-3 text-center"
          animate={reduce ? undefined : { scale: [0.9, 1.05, 1], opacity: [0, 1, 1] }}
          transition={{ duration: 4.2, repeat: Infinity, times: [0.68, 0.76, 0.85] }}
        >
          <div className="font-display text-lg font-black text-up">GRADUATED</div>
          <div className="font-mono text-[11px] text-white/50">Liquidity seeded automatically</div>
        </motion.div>
      </div>
    </div>
  );
}
