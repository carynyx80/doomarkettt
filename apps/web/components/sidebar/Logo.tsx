import { LogoMark } from "@/components/brand/LogoMark";
import { cn } from "@/lib/cn";

/** App (dark) logo: mark on a dark tile + wordmark. Collapsed shows only the mark. */
export function Logo({ collapsed, className }: { collapsed?: boolean; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark variant="tile" className="h-8 w-8" />
      {!collapsed && <span className="font-display text-[17px] font-extrabold tracking-tight">DOOMARKET</span>}
    </span>
  );
}
