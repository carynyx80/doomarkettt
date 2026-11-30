import { cn } from "./util";

const STYLES: Record<string, string> = {
  PENDING: "border-white/15 bg-white/5 text-white/70",
  REVIEW: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  APPROVED: "border-[#A78BFA]/30 bg-[#7C3AED]/15 text-[#C4B5FD]",
  BROADCAST: "border-[#A78BFA]/40 bg-[#7C3AED]/20 text-[#C4B5FD]",
  CONFIRMED: "border-[#A78BFA]/50 bg-[#7C3AED]/30 text-white",
  CREDITED: "border-[#A78BFA]/50 bg-[#7C3AED]/30 text-white",
  FAILED: "border-red-400/30 bg-red-500/10 text-red-300",
  REJECTED: "border-red-400/30 bg-red-500/10 text-red-300",
  LIVE: "border-[#A78BFA]/30 bg-[#7C3AED]/15 text-[#C4B5FD]",
  STEALTH: "border-white/15 bg-white/5 text-white/60",
  GRADUATING: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  GRADUATED: "border-[#A78BFA]/50 bg-[#7C3AED]/30 text-white",
  DONE: "border-[#A78BFA]/50 bg-[#7C3AED]/30 text-white",
};

export function StatusChip({ status, className }: { status: string; className?: string }) {
  const live = status === "BROADCAST" || status === "GRADUATING" || status === "PENDING";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[11px] uppercase leading-4 tracking-wider sm:text-[10px]",
        STYLES[status] ?? "border-white/15 bg-white/5 text-white/70",
        className,
      )}
    >
      {live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
      {status}
    </span>
  );
}
