"use client";

import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "./util";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-shimmer rounded-md bg-[linear-gradient(90deg,rgba(255,255,255,0.03)_0%,rgba(255,255,255,0.08)_50%,rgba(255,255,255,0.03)_100%)] bg-[length:200%_100%]",
        className,
      )}
    />
  );
}

export function Panel({ children, className, title, action }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode }) {
  return (
    <section className={cn("relative rounded-2xl border border-white/[0.06] bg-ink-800 p-4 sm:p-5", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-xs font-medium uppercase tracking-[0.2em] text-white/45">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageTitle({ title, sub, right }: { title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-5 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="break-words font-display text-[28px] font-semibold leading-tight tracking-tight text-white sm:text-4xl">{title}</h1>
        {sub && <p className="mt-1.5 max-w-xl text-sm text-white/50">{sub}</p>}
      </div>
      {right}
    </motion.div>
  );
}

export function Empty({ icon, title, body, children }: { icon?: ReactNode; title: string; body?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 px-5 py-8 text-center sm:py-10">
      {icon && <div className="mb-3 text-purple-light">{icon}</div>}
      <p className="font-medium text-white">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-white/45">{body}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

/** Green/red ONLY for price change. */
export function Change({ bps, className }: { bps: number; className?: string }) {
  const up = bps > 0;
  const down = bps < 0;
  return (
    <span className={cn("font-mono tabular-nums", up ? "text-up" : down ? "text-down" : "text-white/45", className)}>
      {up ? "+" : ""}
      {(bps / 100).toFixed(2)}%
    </span>
  );
}

/** Signed HYPE PnL value, green/red. */
export function Signed({ value, children, className }: { value: bigint; children: ReactNode; className?: string }) {
  return <span className={cn("font-mono tabular-nums", value > 0n ? "text-up" : value < 0n ? "text-down" : "text-white/60", className)}>{children}</span>;
}

export function Toggle({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition before:absolute before:-inset-x-1 before:-inset-y-2.5 before:content-[''] disabled:opacity-40",
        checked ? "border-purple bg-purple shadow-glow" : "border-white/10 bg-white/5",
      )}
    >
      <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 35 }} className={cn("h-4 w-4 rounded-full bg-white", checked ? "ml-6" : "ml-1")} />
    </button>
  );
}

export const inputCls =
  "w-full min-h-[44px] rounded-xl border border-white/[0.08] bg-ink px-3.5 py-2.5 text-base text-white sm:text-sm placeholder:text-white/25 outline-none transition focus:border-purple/60 focus:shadow-[0_0_0_3px_rgba(124,58,237,0.18)]";

export function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between text-xs font-medium text-white/60">
        {label}
        {hint && <span className="font-normal text-white/35">{hint}</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-xs text-red-300">{error}</span>}
    </label>
  );
}

export function Seg<T extends string>({ value, options, onChange, className }: { value: T; options: { v: T; label: ReactNode }[]; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cn("inline-flex rounded-xl border border-white/[0.06] bg-white/[0.02] p-1", className)}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          className={cn("relative min-h-[40px] rounded-lg px-3 py-1.5 text-sm transition", value === o.v ? "text-white" : "text-white/45 hover:text-white/80")}
        >
          {value === o.v && <motion.span layoutId={`seg-${options.map((x) => x.v).join("")}`} className="absolute inset-0 rounded-lg bg-white/[0.08]" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Small copy-to-clipboard icon button (44px hit area on touch). */
export function CopyButton({ value, label = "Copy", className }: { value: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={done ? "Copied" : label}
      title={done ? "Copied" : label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void navigator.clipboard?.writeText(value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        });
      }}
      className={cn(
        "relative inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white/40 transition hover:bg-white/5 hover:text-white before:absolute before:-inset-2.5 before:content-['']",
        done && "text-purple-light",
        className,
      )}
    >
      {done ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}
