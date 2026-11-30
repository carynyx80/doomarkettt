"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/cn";

const GLYPHS = "█▓▒░#$%&*0123456789ABCDEFabcdef";

/** ████ bars that "decrypt" into `value` with a scramble when `reveal` becomes true. */
export function Redacted({ value, reveal = false, className }: { value: string; reveal?: boolean; className?: string }) {
  const reduce = useReducedMotion();
  const [text, setText] = useState(() => (reveal ? value : "█".repeat(Math.max(4, value.length))));
  const raf = useRef<number | null>(null);

  useEffect(() => {
    const len = Math.max(4, value.length);
    if (!reveal) {
      setText("█".repeat(len));
      return;
    }
    if (reduce) {
      setText(value);
      return;
    }
    const start = performance.now();
    const duration = 450 + value.length * 25;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const settled = Math.floor(p * value.length);
      let out = value.slice(0, settled);
      for (let i = settled; i < value.length; i++) {
        out += value[i] === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      setText(out);
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [reveal, value, reduce]);

  return (
    <span
      className={cn("font-mono tabular whitespace-nowrap", !reveal && "select-none tracking-tighter opacity-80", className)}
      aria-label={reveal ? value : "redacted"}
    >
      {text}
    </span>
  );
}
