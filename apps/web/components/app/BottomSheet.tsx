"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useDragControls, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { useFocusTrap, useScrollLock } from "@/lib/a11y";

/**
 * Mobile bottom sheet. Drag the handle (or header) down to dismiss.
 * `locked` blocks every dismissal path (e.g. while an order is in flight).
 */
export function BottomSheet({
  open,
  onClose,
  title,
  locked,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  locked?: boolean;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const drag = useDragControls();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const close = () => {
    if (!locked) onClose();
  };
  useScrollLock(open);
  useFocusTrap(ref, open, close);
  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="app-dark fixed inset-0 z-[95] flex items-end justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={close} aria-hidden="true" />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            initial={reduce ? { opacity: 0 } : { y: "100%" }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: "100%" }}
            transition={{ type: "spring", stiffness: 420, damping: 40 }}
            drag={locked ? false : "y"}
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, i) => {
              if (i.offset.y > 110 || i.velocity.y > 600) close();
            }}
            className="relative flex max-h-[calc(100dvh-env(safe-area-inset-top)-16px)] w-full max-w-xl flex-col rounded-t-3xl border border-b-0 border-white/10 bg-ink-800 shadow-[0_-20px_60px_rgba(0,0,0,0.6)] outline-none"
            tabIndex={-1}
          >
            <div className="shrink-0 cursor-grab touch-none select-none px-4 pt-2.5 active:cursor-grabbing" onPointerDown={(e) => !locked && drag.start(e)}>
              <div className="mx-auto h-1.5 w-10 rounded-full bg-white/20" aria-hidden="true" />
              <div className="flex min-h-[44px] items-center justify-between gap-3 py-1">
                {title ? (
                  <h2 id={titleId} className="min-w-0 truncate font-display text-base font-semibold text-white">
                    {title}
                  </h2>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={close}
                  disabled={locked}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="-mr-2 flex h-11 w-11 items-center justify-center rounded-xl text-white/60 hover:bg-white/5 hover:text-white disabled:opacity-30"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overscroll-contain overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom)+16px)]">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
