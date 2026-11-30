"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { GripVertical } from "lucide-react";
import { cn } from "@/lib/cn";
import { fakeTrades, type FakeTrade } from "./fake";

function Rows({ trades, redacted }: { trades: FakeTrade[]; redacted: boolean }) {
  return (
    <div className="flex h-full flex-col">
      <div className="grid grid-cols-[2.25rem_1fr_2.75rem_4rem] gap-2 border-b border-white/10 px-3 py-3 min-[400px]:grid-cols-[3rem_1fr_3.5rem_5rem] min-[400px]:px-4 text-[10px] font-bold uppercase tracking-widest text-white/35 sm:grid-cols-[3.5rem_1fr_4rem_6rem_4.5rem] sm:px-6">
        <span>Age</span>
        <span>Wallet</span>
        <span>Side</span>
        <span className="text-right">Size</span>
        <span className="hidden text-right sm:block">Token</span>
      </div>
      {trades.map((t, i) => (
        <div
          key={i}
          className="grid grid-cols-[2.25rem_1fr_2.75rem_4rem] items-center gap-2 border-b border-white/[0.04] px-3 py-2.5 min-[400px]:grid-cols-[3rem_1fr_3.5rem_5rem] min-[400px]:px-4 font-mono text-[12px] sm:grid-cols-[3.5rem_1fr_4rem_6rem_4.5rem] sm:px-6 sm:text-[13px]"
        >
          <span className="text-white/35">{t.time}</span>
          {redacted ? (
            <span className="block h-3 w-full max-w-[7.5rem] rounded-sm bg-purple-light/45" />
          ) : (
            <span className="truncate text-white">{t.wallet}</span>
          )}
          <span className={t.side === "buy" ? "text-up" : "text-down"}>{t.side.toUpperCase()}</span>
          {redacted ? (
            <span className="ml-auto block h-3 w-full max-w-[3.25rem] rounded-sm bg-purple-light/45" />
          ) : (
            <span className={cn("text-right tabular", Number(t.size) > 100 ? "font-bold text-amber-300" : "text-white")}>{t.size}</span>
          )}
          <span className="hidden text-right text-white/60 sm:block">{t.token}</span>
        </div>
      ))}
    </div>
  );
}

/** Draggable before/after: exposed public launchpad vs. DOOMARKET's redacted feed. */
export function SniperSlider() {
  const trades = useMemo(() => fakeTrades(9, 11), []);
  const [pct, setPct] = useState(50);
  const boxRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const setFromX = useCallback((clientX: number) => {
    const r = boxRef.current?.getBoundingClientRect();
    if (!r) return;
    setPct(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  }, []);

  return (
    <section className="relative z-10 px-4 py-16 sm:px-6 sm:py-24 lg:py-28">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 max-w-3xl sm:mb-10">
          <div className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-purple">Drag to compare</div>
          <h2 className="font-display text-3xl font-black leading-[1.02] tracking-tight sm:text-5xl">
            What snipers see.
            <br />
            <span className="text-black/35">vs. what they see on DOOMARKET.</span>
          </h2>
        </div>

        <div
          ref={boxRef}
          className="relative cursor-ew-resize select-none overflow-hidden rounded-3xl bg-ink text-white shadow-[0_30px_80px_rgba(10,10,11,0.25)] [touch-action:pan-y]"
          onPointerDown={(e) => {
            dragging.current = true;
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            setFromX(e.clientX);
          }}
          onPointerMove={(e) => dragging.current && setFromX(e.clientX)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          {/* left: exposed */}
          <div className="relative">
            <div className="flex items-center justify-between px-3 pt-4 min-[400px]:px-4 sm:px-6 sm:pt-5">
              <span className="rounded-full bg-down/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-down">Public launchpad</span>
            </div>
            <div className="pt-3">
              <Rows trades={trades} redacted={false} />
            </div>
            {/* handle track: keeps the grip off the rows so it never covers trade text */}
            <div className="h-16" />
          </div>
          {/* right: redacted, clipped from divider */}
          <div className="absolute inset-0 bg-[#100d16]" style={{ clipPath: `inset(0 0 0 ${pct}%)` }} aria-hidden="true">
            <div className="flex items-center justify-end px-3 pt-4 min-[400px]:px-4 sm:px-6 sm:pt-5">
              <span className="rounded-full bg-purple/20 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-purple-light">DOOMARKET</span>
            </div>
            <div className="pt-3">
              <Rows trades={trades} redacted />
            </div>
          </div>

          {/* divider */}
          <div className="pointer-events-none absolute inset-y-0" style={{ left: `${pct}%` }}>
            <div className="absolute inset-y-0 -translate-x-1/2 border-l-2 border-purple shadow-[0_0_20px_rgba(124,58,237,0.8)]" />
          </div>
          {/* grip: clamped so it stays fully visible at 0% / 100% */}
          <div className="pointer-events-none absolute inset-x-0 bottom-2 h-12">
            <div
              role="slider"
              tabIndex={0}
              aria-label="Compare public launchpad and DOOMARKET"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(pct)}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") setPct((p) => Math.max(0, p - 5));
                if (e.key === "ArrowRight") setPct((p) => Math.min(100, p + 5));
                if (e.key === "Home") setPct(0);
                if (e.key === "End") setPct(100);
              }}
              style={{ left: `clamp(1.75rem, ${pct}%, calc(100% - 1.75rem))` }}
              className="pointer-events-auto absolute top-0 flex h-12 w-12 -translate-x-1/2 cursor-ew-resize touch-none items-center justify-center rounded-full bg-purple text-white shadow-glow-lg outline-none ring-4 ring-purple/30 focus-visible:ring-purple-light"
            >
              <GripVertical className="h-5 w-5" />
            </div>
          </div>
        </div>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-black/50">
          Same trades. On a public launchpad every wallet and size is a signal to copy, front-run or dump on. On DOOMARKET the feed only shows that a trade happened.
        </p>
      </div>
    </section>
  );
}
