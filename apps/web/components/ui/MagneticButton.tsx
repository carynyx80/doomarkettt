"use client";

import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { useRef, type ReactNode, type MouseEvent } from "react";
import { cn } from "@/lib/cn";

export interface MagneticButtonProps {
  children: ReactNode;
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  className?: string;
  strength?: number;
  disabled?: boolean;
  type?: "button" | "submit";
  "aria-label"?: string;
}

/** A button that leans toward the cursor with a spring. */
export function MagneticButton({ children, onClick, className, strength = 0.35, disabled, type = "button", ...rest }: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 15, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 220, damping: 15, mass: 0.4 });

  const onMove = (e: MouseEvent<HTMLButtonElement>) => {
    if (reduce || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  };
  const reset = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      onClick={onClick}
      onMouseMove={onMove}
      onMouseLeave={reset}
      style={{ x: sx, y: sy }}
      whileTap={reduce ? undefined : { scale: 0.96 }}
      className={cn(
        "relative inline-flex items-center justify-center gap-2 rounded-full bg-purple px-8 py-4 font-semibold text-white",
        "shadow-[0_10px_40px_rgba(124,58,237,0.45)] transition-shadow hover:shadow-[0_14px_60px_rgba(124,58,237,0.6)]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-light focus-visible:ring-offset-2",
        "disabled:opacity-50",
        className,
      )}
      aria-label={rest["aria-label"]}
    >
      {children}
    </motion.button>
  );
}
