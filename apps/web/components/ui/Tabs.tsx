"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface TabItem<T extends string> {
  value: T;
  label: ReactNode;
  /** Optional shorter label used below the `sm` breakpoint. */
  shortLabel?: ReactNode;
}

export interface TabsProps<T extends string> {
  items: TabItem<T>[];
  value: T;
  onChange: (v: T) => void;
  /** Applied to the outer wrapper (backward compatible). */
  className?: string;
  /** Stretch to the container width; tabs share space equally when they fit. */
  fullWidth?: boolean;
  /** "md" (default) or "sm" for dense toolbars. */
  size?: "sm" | "md";
  "aria-label"?: string;
}

/**
 * Segmented tabs with a sliding indicator. Horizontally scrollable when the
 * tabs don't fit (hidden scrollbar, edge fade masks, snap); the active tab is
 * kept in view. Arrow / Home / End keys move between tabs.
 */
export function Tabs<T extends string>({ items, value, onChange, className, fullWidth, size = "md", "aria-label": ariaLabel }: TabsProps<T>) {
  const id = useId();
  const reduce = useReducedMotion();
  const scroller = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState({ start: false, end: false });

  const updateFade = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const start = el.scrollLeft > 2;
    const end = max - el.scrollLeft > 2;
    setFade((f) => (f.start === start && f.end === end ? f : { start, end }));
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    updateFade();
    const ro = new ResizeObserver(updateFade);
    ro.observe(el);
    el.addEventListener("scroll", updateFade, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", updateFade);
    };
  }, [updateFade]);

  // keep the active tab in view (scroll the strip only, never the page)
  useEffect(() => {
    const el = scroller.current;
    const btn = el?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!el || !btn) return;
    if (el.scrollWidth <= el.clientWidth) return;
    const pad = 24; // matches scroll-px-6 so the target is also a snap position
    const left = btn.offsetLeft - el.offsetLeft;
    const right = left + btn.offsetWidth;
    const visible = left - pad >= el.scrollLeft && right + pad <= el.scrollLeft + el.clientWidth;
    if (visible) return;
    const max = el.scrollWidth - el.clientWidth;
    el.scrollTo({ left: Math.min(max, Math.max(0, left - pad)), behavior: reduce ? "auto" : "smooth" });
  }, [value, reduce]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = items.findIndex((it) => it.value === value);
    let next = -1;
    if (e.key === "ArrowRight") next = (i + 1) % items.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + items.length) % items.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    if (next < 0) return;
    e.preventDefault();
    onChange(items[next].value);
    scroller.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div className={cn("relative min-w-0 max-w-full", fullWidth ? "flex w-full" : "inline-flex", className)}>
      <div
        ref={scroller}
        role="tablist"
        aria-label={ariaLabel}
        aria-orientation="horizontal"
        onKeyDown={onKeyDown}
        data-fade-start={fade.start}
        data-fade-end={fade.end}
        className={cn(
          "no-scrollbar fade-x flex max-w-full snap-x snap-proximity scroll-px-6 gap-1 overflow-x-auto overscroll-x-contain rounded-xl bg-white/[0.04] p-1",
          fullWidth && "w-full",
        )}
      >
        {items.map((it) => {
          const active = it.value === value;
          return (
            <button
              key={it.value}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(it.value)}
              className={cn(
                "relative shrink-0 snap-start whitespace-nowrap rounded-lg font-semibold outline-none transition-colors",
                "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-light",
                size === "sm" ? "min-h-8 px-3 text-xs" : "min-h-9 px-3.5 text-sm",
                fullWidth && "flex-1",
                active ? "text-white" : "text-white/50 hover:text-white/80",
              )}
            >
              {active && (
                <motion.span
                  layoutId={`tab-${id}`}
                  className="absolute inset-0 rounded-lg bg-purple/25 shadow-glow ring-1 ring-purple/50"
                  transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 400, damping: 34 }}
                />
              )}
              {it.shortLabel ? (
                <>
                  <span className="relative sm:hidden">{it.shortLabel}</span>
                  <span className="relative hidden sm:inline">{it.label}</span>
                </>
              ) : (
                <span className="relative">{it.label}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
