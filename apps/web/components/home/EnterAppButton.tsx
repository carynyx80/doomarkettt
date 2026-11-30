"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { cn } from "@/lib/cn";

/** Big purple magnetic CTA that plays a full-screen black wipe, then routes to /app. */
export function EnterAppButton({ className, label = "Enter App", size = "lg" }: { className?: string; label?: string; size?: "md" | "lg" }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    router.prefetch("/app");
  }, [router]);

  const go = (e: MouseEvent<HTMLButtonElement>) => {
    if (reduce) {
      router.push("/app");
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    setOrigin({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  };

  return (
    <>
      <MagneticButton
        onClick={go}
        className={cn(size === "lg" ? "px-9 py-5 text-lg sm:px-11 sm:text-xl" : "px-6 py-3 text-sm", "group", className)}
        aria-label={label}
      >
        <span>{label}</span>
        <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
      </MagneticButton>
      {mounted &&
        createPortal(
          <AnimatePresence>
            {origin && (
              <motion.div
                key="wipe"
                className="fixed inset-0 z-[200] bg-ink"
                initial={{ clipPath: `circle(0px at ${origin.x}px ${origin.y}px)` }}
                animate={{ clipPath: `circle(150vmax at ${origin.x}px ${origin.y}px)` }}
                transition={{ duration: 0.7, ease: [0.76, 0, 0.24, 1] }}
                onAnimationComplete={() => router.push("/app")}
              >
                <motion.div
                  className="flex h-full items-center justify-center"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.35, duration: 0.3 }}
                >
                  <span className="font-display text-2xl font-black tracking-tight text-white sm:text-4xl">
                    DOOMARKET<span className="text-purple-light">.</span>
                  </span>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
