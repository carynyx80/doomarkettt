"use client";

import { motion, useAnimationFrame, useMotionValue, useMotionValueEvent, useReducedMotion, useSpring } from "framer-motion";
import { useEffect, useMemo, useRef } from "react";
import { EnterAppButton } from "./EnterAppButton";
import { fakeAddr, rng, short } from "./fake";

const WORDS = ["LAUNCH", "IN", "THE", "DARK."];

interface Chip {
  addr: string;
  left: number; // %
  top: number; // %
  amount: string;
  dur: number;
  delay: number;
  mobile: boolean;
}

function useChips(): Chip[] {
  return useMemo(() => {
    const r = rng(42);
    // hand-placed-ish positions around the headline, kept inside 4..96% to avoid overflow
    const spots: [number, number][] = [
      [6, 14], [70, 10], [40, 6], [84, 30], [4, 46], [76, 56], [12, 76], [58, 82], [86, 80], [30, 90], [50, 30], [22, 30],
    ];
    return spots.map(([left, top], i) => ({
      addr: short(fakeAddr(r)),
      left,
      top,
      amount: `${(r() * 90 + 2).toFixed(1)} HYPE`,
      dur: 6 + r() * 6,
      delay: -r() * 6,
      mobile: i % 2 === 0,
    }));
  }, []);
}

export function Hero() {
  const reduce = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const chipRefs = useRef<(HTMLDivElement | null)[]>([]);
  const centers = useRef<{ x: number; y: number }[]>([]);
  const size = useRef({ w: 1, h: 1 });
  const lastPointer = useRef(0);
  const chips = useChips();

  const tx = useMotionValue(0);
  const ty = useMotionValue(0);
  const ox = useSpring(tx, { stiffness: 60, damping: 16, mass: 0.9 });
  const oy = useSpring(ty, { stiffness: 60, damping: 16, mass: 0.9 });

  // Measure chip centers relative to the section.
  useEffect(() => {
    const measure = () => {
      const s = sectionRef.current;
      if (!s) return;
      const sr = s.getBoundingClientRect();
      size.current = { w: sr.width, h: sr.height };
      centers.current = chipRefs.current.map((el) => {
        if (!el) return { x: -9999, y: -9999 };
        const r = el.getBoundingClientRect();
        return { x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height / 2 };
      });
      if (tx.get() === 0 && ty.get() === 0) {
        tx.set(sr.width * 0.62);
        ty.set(sr.height * 0.45);
        ox.jump(sr.width * 0.62);
        oy.jump(sr.height * 0.45);
      }
      applyBlur(ox.get(), oy.get());
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (sectionRef.current) ro.observe(sectionRef.current);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyBlur = (x: number, y: number) => {
    const R = Math.max(220, Math.min(size.current.w, 900) * 0.42);
    centers.current.forEach((c, i) => {
      const el = chipRefs.current[i];
      if (!el) return;
      const d = Math.hypot(c.x - x, c.y - y);
      const k = Math.max(0, 1 - d / R);
      const blur = k * k * 12;
      el.style.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : "none";
      el.style.opacity = String(1 - k * 0.45);
    });
  };

  useMotionValueEvent(ox, "change", (x) => applyBlur(x, oy.get()));
  useMotionValueEvent(oy, "change", (y) => applyBlur(ox.get(), y));

  // Idle drift when the pointer hasn't moved recently (and on touch devices).
  useAnimationFrame((t) => {
    if (reduce) return;
    if (performance.now() - lastPointer.current < 2500) return;
    const { w, h } = size.current;
    tx.set(w * (0.55 + Math.sin(t / 3200) * 0.28));
    ty.set(h * (0.48 + Math.cos(t / 2600) * 0.22));
  });

  const onPointerMove = (e: React.PointerEvent) => {
    if (reduce || e.pointerType === "touch") return;
    const s = sectionRef.current;
    if (!s) return;
    const r = s.getBoundingClientRect();
    lastPointer.current = performance.now();
    tx.set(e.clientX - r.left);
    ty.set(e.clientY - r.top);
  };

  return (
    <section
      ref={sectionRef}
      onPointerMove={onPointerMove}
      className="relative isolate flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-4 pb-20 pt-28 sm:px-6"
    >
      {/* the veil / orb */}
      <motion.div aria-hidden="true" className="pointer-events-none absolute left-0 top-0 -z-10" style={{ x: ox, y: oy }}>
        <div className="relative -translate-x-1/2 -translate-y-1/2">
          <div
            className="h-[380px] w-[380px] rounded-full opacity-90 blur-[60px] sm:h-[560px] sm:w-[560px]"
            style={{ background: "radial-gradient(circle at 40% 40%, #A78BFA 0%, #7C3AED 38%, rgba(91,33,182,0.55) 62%, transparent 72%)" }}
          />
          <div
            className="absolute left-1/2 top-1/2 h-[200px] w-[200px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[30px] sm:h-[280px] sm:w-[280px]"
            style={{ background: "radial-gradient(circle, rgba(10,10,11,0.55) 0%, rgba(76,29,149,0.4) 50%, transparent 75%)" }}
          />
        </div>
      </motion.div>

      {/* floating wallet chips */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-[5]">
        {chips.map((c, i) => (
          <div
            key={i}
            ref={(el) => {
              chipRefs.current[i] = el;
            }}
            className={`absolute ${c.mobile ? "" : "hidden sm:block"}`}
            style={{ ...(c.left > 60 ? { right: `${100 - c.left - 8}%` } : { left: `${c.left}%` }), top: `${c.top}%`, transition: "filter 120ms linear, opacity 120ms linear" }}
          >
            <div
              className="flex items-center gap-2 whitespace-nowrap rounded-full border border-black/[0.07] bg-white/80 px-3 py-1.5 font-mono text-[11px] text-ink shadow-[0_6px_24px_rgba(10,10,11,0.06)] backdrop-blur-sm sm:text-xs"
              style={reduce ? undefined : { animation: `float-y ${c.dur}s ease-in-out ${c.delay}s infinite` }}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${i % 3 === 0 ? "bg-down" : "bg-up"}`} />
              <span>{c.addr}</span>
              <span className="hidden text-black/40 md:inline">{c.amount}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="relative z-10 mx-auto flex max-w-[1400px] flex-col items-center text-center">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/70 px-3 py-1 text-xs font-semibold backdrop-blur"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-purple" />
          The private launchpad on Elysium
        </motion.div>
        <h1 className="font-display font-black leading-[0.88] tracking-tightest text-ink" style={{ fontSize: "clamp(3rem, 11.5vw, 11rem)" }}>
          <span className="sr-only">Launch in the dark.</span>
          <span aria-hidden="true" className="flex flex-wrap justify-center gap-x-[0.22em]">
            {WORDS.map((w, i) => (
              <span key={w} className="inline-block overflow-hidden pb-[0.06em]">
                <motion.span
                  className={`inline-block ${w === "DARK." ? "text-purple" : ""}`}
                  initial={reduce ? false : { y: "110%", rotate: 4 }}
                  animate={{ y: "0%", rotate: 0 }}
                  transition={{ delay: 0.1 + i * 0.11, duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                >
                  {w}
                </motion.span>
              </span>
            ))}
          </span>
        </h1>
        <motion.p
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.6 }}
          className="mt-8 max-w-xl text-balance text-base font-medium text-black/60 sm:text-lg"
        >
          Hidden buyers. Zero snipers. Stealth launches that graduate straight to DEX. Your wallet and size never hit the public feed.
        </motion.p>
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.75, duration: 0.6 }}
          className="mt-10"
        >
          <EnterAppButton />
        </motion.div>
      </div>
    </section>
  );
}
