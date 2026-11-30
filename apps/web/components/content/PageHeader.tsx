import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-8 max-w-3xl sm:mb-10">
      {eyebrow && <div className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-purple-light">{eyebrow}</div>}
      <h1 className="break-words font-display text-[28px] font-extrabold leading-[1.08] tracking-tight min-[380px]:text-3xl sm:text-5xl">{title}</h1>
      {children && <div className="mt-3 text-[15px] leading-relaxed text-white/60 sm:mt-4 sm:text-lg">{children}</div>}
    </header>
  );
}
