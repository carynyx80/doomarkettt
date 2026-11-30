import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-10 max-w-3xl">
      {eyebrow && <div className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-purple-light">{eyebrow}</div>}
      <h1 className="font-display text-3xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">{title}</h1>
      {children && <div className="mt-4 text-base leading-relaxed text-white/60 sm:text-lg">{children}</div>}
    </header>
  );
}
