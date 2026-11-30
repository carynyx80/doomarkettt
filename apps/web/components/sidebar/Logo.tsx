import { LogoMark } from "@/components/brand/LogoMark";
import { cn } from "@/lib/cn";

/**
 * App (dark) logo: mark on a dark tile + wordmark. Collapsed shows only the mark.
 * `compact` hides the wordmark on very narrow screens (< 360px).
 */
export function Logo({ collapsed, compact, className }: { collapsed?: boolean; compact?: boolean; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark variant="tile" className="h-8 w-8" />
      {!collapsed && (
        <span className={cn("font-display text-[17px] font-extrabold tracking-tight", compact && "hidden min-[360px]:inline")}>DOOMARKET</span>
      )}
    </span>
  );
}
