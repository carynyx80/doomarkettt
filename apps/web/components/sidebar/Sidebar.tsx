"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronsLeft, ChevronsRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAccount } from "wagmi";
import { ELYSIUM_CHAIN_ID } from "@doomarket/shared";
import { useFocusTrap, useScrollLock, storageGet, storageSet } from "@/lib/a11y";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { fmtHype } from "@/lib/format";
import { useConfig, usePortfolio } from "@/lib/hooks";
import { Logo } from "./Logo";
import { NAV, isActive, type NavItem } from "./nav";
import { WalletButton } from "./WalletButton";
import { XLink } from "@/components/brand/XLogo";

const STORAGE_KEY = "doomarket.sidebar.collapsed";
const W_OPEN = 248;
const W_COLLAPSED = 76;

function NavList({ collapsed, idPrefix, onNavigate }: { collapsed: boolean; idPrefix: string; onNavigate?: () => void }) {
  const pathname = usePathname() ?? "";
  const { isAdmin } = useAuth();
  const reduce = useReducedMotion();
  const items = NAV.filter((i) => !i.admin || isAdmin);
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item: NavItem) => {
        const active = isActive(pathname, item);
        const Icon = item.icon;
        return (
          <li key={item.href} className="group relative">
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              aria-label={collapsed ? item.label : undefined}
              className={cn(
                "relative flex h-10 items-center gap-3 rounded-xl text-sm font-semibold outline-none transition-colors",
                "focus-visible:ring-2 focus-visible:ring-purple-light",
                collapsed ? "justify-center px-0" : "px-3",
                active ? "text-white" : "text-white/55 hover:bg-white/[0.04] hover:text-white",
              )}
            >
              {active && (
                <motion.span
                  layoutId={`${idPrefix}-active`}
                  className="absolute inset-0 rounded-xl bg-purple/20 shadow-[0_0_24px_rgba(124,58,237,0.35)] ring-1 ring-purple/45"
                  transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
                >
                  <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-purple-light shadow-[0_0_10px_#A78BFA]" />
                </motion.span>
              )}
              <Icon className={cn("relative h-[18px] w-[18px] shrink-0", active && "text-purple-light")} />
              {!collapsed && <span className="relative truncate">{item.label}</span>}
            </Link>
            {collapsed && (
              <span
                role="tooltip"
                className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg border border-white/10 bg-ink-700 px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-xl transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
              >
                {item.label}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function SidebarFooter({ collapsed }: { collapsed: boolean }) {
  const { isConnected, chainId } = useAccount();
  const { status } = useAuth();
  const { data: portfolio } = usePortfolio();
  const { data: config } = useConfig();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const onChain = chainId === ELYSIUM_CHAIN_ID;
  const paper = config?.mode === "paper";

  return (
    <div className="flex flex-col gap-3 border-t border-white/[0.06] pt-4">
      {paper && (
        <div className={cn("flex", collapsed ? "justify-center" : "")}>
          <span
            title="Paper mode: balances are simulated"
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
            {collapsed ? "Paper" : "Paper mode"}
          </span>
        </div>
      )}
      {mounted && status === "authed" && (
        <div className={cn("rounded-xl bg-white/[0.03] px-3 py-2", collapsed && "px-1 text-center")}>
          {!collapsed && <div className="text-[10px] font-semibold uppercase tracking-wider text-white/40">Balance</div>}
          <div className="truncate font-mono text-sm tabular text-white" title={portfolio ? `${fmtHype(portfolio.balances.HYPE, 6)} HYPE` : undefined}>
            {portfolio ? fmtHype(portfolio.balances.HYPE, collapsed ? 1 : 4) : "…"}
            {!collapsed && <span className="ml-1 text-white/40">HYPE</span>}
          </div>
        </div>
      )}
      <XLink
        showHandle={!collapsed}
        className={cn("rounded-lg px-2 py-1.5 text-xs font-semibold text-white/50 hover:bg-white/[0.04] hover:text-white", collapsed && "justify-center")}
      />
      <WalletButton collapsed={collapsed} />
      {mounted && isConnected && (
        <div className={cn("flex items-center gap-2 text-[11px] font-semibold", collapsed ? "justify-center" : "px-1")} title={onChain ? "Connected to Elysium" : "Wrong network"}>
          <span className="relative flex h-2 w-2">
            {onChain && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-up opacity-50" />}
            <span className={cn("relative inline-flex h-2 w-2 rounded-full", onChain ? "bg-up" : "bg-down")} />
          </span>
          {!collapsed && <span className={onChain ? "text-white/50" : "text-down"}>{onChain ? "Elysium" : "Wrong network"}</span>}
        </div>
      )}
    </div>
  );
}

/** Desktop collapsible sidebar + mobile drawer. Holds ALL app navigation. */
export function Sidebar() {
  const reduce = useReducedMotion();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCollapsed(storageGet(STORAGE_KEY) === "1");
  }, []);
  const toggle = () => {
    setCollapsed((c) => {
      storageSet(STORAGE_KEY, c ? "0" : "1");
      return !c;
    });
  };

  // close drawer on navigation
  useEffect(() => setMobileOpen(false), [pathname]);
  useScrollLock(mobileOpen);
  useFocusTrap(drawerRef, mobileOpen, () => setMobileOpen(false));

  return (
    <>
      {/* Desktop */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? W_COLLAPSED : W_OPEN }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 300, damping: 34 }}
        className="sticky top-0 z-40 hidden h-[100dvh] shrink-0 flex-col border-r border-white/[0.06] bg-ink-900/95 px-3 py-4 md:flex"
        aria-label="Primary"
      >
        <div className={cn("mb-6 flex items-center", collapsed ? "justify-center" : "justify-between px-2")}>
          <Link href="/" aria-label="DOOMARKET home" className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-purple-light">
            <Logo collapsed={collapsed} />
          </Link>
          {!collapsed && (
            <button onClick={toggle} className="rounded-lg p-1.5 text-white/40 hover:bg-white/5 hover:text-white" aria-label="Collapse sidebar">
              <ChevronsLeft className="h-4 w-4" />
            </button>
          )}
        </div>
        {collapsed && (
          <button onClick={toggle} className="mx-auto mb-4 rounded-lg p-1.5 text-white/40 hover:bg-white/5 hover:text-white" aria-label="Expand sidebar">
            <ChevronsRight className="h-4 w-4" />
          </button>
        )}
        <nav className={cn("-mx-1 flex-1 px-1", collapsed ? "overflow-visible" : "no-scrollbar overflow-y-auto")}>
          <NavList collapsed={collapsed} idPrefix="desk" />
        </nav>
        <SidebarFooter collapsed={collapsed} />
      </motion.aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-white/[0.06] bg-ink-900/90 px-4 backdrop-blur-xl md:hidden">
        <button
          onClick={() => setMobileOpen(true)}
          className="-ml-2 rounded-lg p-2 text-white/80 hover:bg-white/5"
          aria-label="Open menu"
          aria-expanded={mobileOpen}
          aria-controls="mobile-drawer"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Link href="/" aria-label="DOOMARKET home">
          <Logo />
        </Link>
        <span className="w-9" />
      </div>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div className="fixed inset-0 z-[90] md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-hidden="true" />
            <motion.div
              id="mobile-drawer"
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
              initial={reduce ? { opacity: 0 } : { x: "-100%" }}
              animate={reduce ? { opacity: 1 } : { x: 0 }}
              exit={reduce ? { opacity: 0 } : { x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
              className="app-dark absolute inset-y-0 left-0 flex w-[82vw] max-w-[300px] flex-col border-r border-white/10 bg-ink-900 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4"
            >
              <div className="mb-6 flex items-center justify-between px-2">
                <Link href="/" aria-label="DOOMARKET home" onClick={() => setMobileOpen(false)}>
                  <Logo />
                </Link>
                <button onClick={() => setMobileOpen(false)} className="rounded-lg p-1.5 text-white/60 hover:bg-white/5 hover:text-white" aria-label="Close menu">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto">
                <NavList collapsed={false} idPrefix="mob" onNavigate={() => setMobileOpen(false)} />
              </nav>
              <SidebarFooter collapsed={false} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
