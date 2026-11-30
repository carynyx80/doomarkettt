"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeftRight, Compass, MoreHorizontal, Rocket, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { isActive, type NavItem } from "./nav";

/** The four primary destinations shown in the bottom bar; everything else lives in the drawer ("More"). */
export const TAB_ITEMS: (NavItem & { short: string; icon: LucideIcon })[] = [
  { href: "/app", label: "Explore", short: "Explore", icon: Compass, match: ["/token", "/tokens"] },
  { href: "/launch", label: "Launch", short: "Launch", icon: Rocket },
  { href: "/portfolio", label: "Portfolio", short: "Portfolio", icon: Wallet },
  { href: "/wallet", label: "Deposit / Withdraw", short: "Wallet", icon: ArrowLeftRight },
];

const itemCls =
  "relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-light active:scale-[0.96]";

function Indicator() {
  const reduce = useReducedMotion();
  return (
    <motion.span
      layoutId="mobile-tab-indicator"
      className="absolute inset-x-2 inset-y-1 rounded-xl bg-purple/15 ring-1 ring-purple/35"
      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 480, damping: 38 }}
    >
      <span className="absolute left-1/2 top-[-5px] h-[3px] w-6 -translate-x-1/2 rounded-full bg-purple-light shadow-[0_0_10px_#A78BFA]" />
    </motion.span>
  );
}

/**
 * Fixed bottom tab bar, below md only. Height = 64px + safe-area inset
 * (exposed as `--app-bottomnav-h` on `.app-shell`).
 */
export function MobileTabBar({ onMore, moreOpen }: { onMore: () => void; moreOpen: boolean }) {
  const pathname = usePathname() ?? "";
  const tabActive = TAB_ITEMS.findIndex((t) => isActive(pathname, t));
  const moreActive = moreOpen || tabActive === -1;

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-white/[0.07] bg-ink-900/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <ul className="mx-auto flex h-16 max-w-lg items-stretch gap-1 px-2 pt-1.5">
        {TAB_ITEMS.map((item, i) => {
          const active = !moreOpen && i === tabActive;
          const Icon = item.icon;
          return (
            <li key={item.href} className="flex flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
                className={cn(itemCls, active ? "text-white" : "text-white/50 hover:text-white/80")}
              >
                {active && <Indicator />}
                <Icon className={cn("relative h-5 w-5", active && "text-purple-light")} />
                <span className="relative leading-none">{item.short}</span>
              </Link>
            </li>
          );
        })}
        <li className="flex flex-1">
          <button
            type="button"
            onClick={onMore}
            aria-label="More navigation"
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            aria-controls="mobile-drawer"
            className={cn(itemCls, moreActive ? "text-white" : "text-white/50 hover:text-white/80")}
          >
            {moreActive && <Indicator />}
            <MoreHorizontal className={cn("relative h-5 w-5", moreActive && "text-purple-light")} />
            <span className="relative leading-none">More</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
