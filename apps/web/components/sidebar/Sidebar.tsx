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
import { useMediaQuery } from "@/components/shell/useMediaQuery";
import { MobileTabBar } from "./MobileTabBar";

const STORAGE_KEY = "doomarket.sidebar.collapsed";
const W_OPEN = 248;
const W_COLLAPSED = 76;

function NavList({ collapsed, idPrefix, onNavigate, touch }: { collapsed: boolean; idPrefix: string; onNavigate?: () => void; touch?: boolean }) {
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
                "relative flex items-center gap-3 rounded-xl text-sm font-semibold outline-none transition-colors",
                "focus-visible:ring-2 focus-visible:ring-purple-light",
                touch ? "h-11" : "h-10",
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

function SidebarFooter({ collapsed, touch }: { collapsed: boolean; touch?: boolean }) {
  const { isConnected, chainId } = useAccount();
  const { status } = useAuth();
  const { data: portfolio } = usePortfolio();
  const { data: config } = useConfig();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const onChain = chainId === ELYSIUM_CHAIN_ID;
  const paper = config?.mode === "paper";

  const paperPill = paper && (
    <span
      title="Paper mode: balances are simulated"
      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
      {touch ? "Paper mode" : "Paper"}
    </span>
  );
  const xLink = (
    <XLink
      showHandle={!collapsed}
      className={cn(
        "min-w-0 rounded-lg text-xs font-semibold text-white/50 outline-none hover:bg-white/[0.04] hover:text-white focus-visible:ring-2 focus-visible:ring-purple-light",
        collapsed ? "h-9 w-9 justify-center" : touch ? "h-11 px-2" : "h-8 px-2",
      )}
    />
  );

  return (
    <div className="flex flex-col gap-2.5 border-t border-white/[0.06] pt-3">
      {collapsed ? (
        <div className="flex flex-col items-center gap-2">
          {paperPill}
          {xLink}
        </div>
      ) : (
        <div className={cn("flex items-center gap-2", paper ? "justify-between" : "justify-start")}>
          {xLink}
          {paperPill}
        </div>
      )}
      {mounted && status === "authed" && (
        <div
          className={cn("rounded-xl bg-white/[0.03] ring-1 ring-white/[0.05]", collapsed ? "px-1 py-1.5 text-center" : "px-3 py-2")}
          title={portfolio ? `${fmtHype(portfolio.balances.HYPE, 6)} HYPE` : undefined}
        >
          {!collapsed && <div className="text-[10px] font-semibold uppercase tracking-wider text-white/40">Balance</div>}
          <div className={cn("truncate font-mono tabular text-white", collapsed ? "text-xs" : "text-sm")}>
            {portfolio ? fmtHype(portfolio.balances.HYPE, collapsed ? 1 : 4) : "…"}
            {!collapsed && <span className="ml-1 text-white/40">HYPE</span>}
          </div>
        </div>
      )}
      <WalletButton collapsed={collapsed} />
      {mounted && isConnected && (
        <div
          className={cn("flex h-4 items-center gap-2 text-[11px] font-semibold", collapsed ? "justify-center" : "px-1")}
          title={onChain ? "Connected to Elysium" : "Wrong network"}
        >
          <span className="relative flex h-2 w-2">
            {onChain && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-up opacity-50" />}
            <span className={cn("relative inline-flex h-2 w-2 rounded-full", onChain ? "bg-up" : "bg-down")} />
          </span>
          {collapsed ? <span className="sr-only">{onChain ? "Elysium" : "Wrong network"}</span> : <span className={onChain ? "text-white/50" : "text-down"}>{onChain ? "Elysium" : "Wrong network"}</span>}
        </div>
      )}
    </div>
  );
}

/** Desktop collapsible sidebar + mobile top bar, bottom tab bar and drawer. Holds ALL app navigation. */
export function Sidebar() {
  const reduce = useReducedMotion();
  const pathname = usePathname();
  const isWide = useMediaQuery("(min-width: 1280px)");
  // persisted preference for >= xl (1280); between md and xl the rail starts collapsed
  // so content isn't squeezed, and can be expanded for the current session.
  const [prefCollapsed, setPrefCollapsed] = useState(false);
  const [tabletExpanded, setTabletExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [animate, setAnimate] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPrefCollapsed(storageGet(STORAGE_KEY) === "1");
  }, []);
  // enable width animation only after the initial (restored / breakpoint) width is applied
  useEffect(() => {
    if (isWide === null || animate) return;
    const id = window.setTimeout(() => setAnimate(true), 50);
    return () => window.clearTimeout(id);
  }, [isWide, animate]);

  const collapsed = isWide === false ? !tabletExpanded : prefCollapsed;
  const toggle = () => {
    if (isWide === false) {
      setTabletExpanded((v) => !v);
      return;
    }
    setPrefCollapsed((c) => {
      storageSet(STORAGE_KEY, c ? "0" : "1");
      return !c;
    });
  };

  // close drawer on navigation
  useEffect(() => setMobileOpen(false), [pathname]);
  useScrollLock(mobileOpen);
  useFocusTrap(drawerRef, mobileOpen, () => setMobileOpen(false));

  const iconBtn =
    "flex h-8 w-8 items-center justify-center rounded-lg text-white/40 outline-none transition-colors hover:bg-white/5 hover:text-white focus-visible:ring-2 focus-visible:ring-purple-light";

  return (
    <>
      {/* Desktop */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? W_COLLAPSED : W_OPEN }}
        transition={reduce || !animate ? { duration: 0 } : { type: "spring", stiffness: 300, damping: 34 }}
        className="sticky top-0 z-40 hidden h-[100dvh] shrink-0 flex-col border-r border-white/[0.06] bg-ink-900/95 px-3 py-4 md:flex"
        aria-label="Sidebar"
      >
        <div className={cn("mb-5 flex h-10 items-center", collapsed ? "justify-center" : "justify-between pl-2")}>
          <Link href="/" aria-label="DOOMARKET home" className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-purple-light">
            <Logo collapsed={collapsed} />
          </Link>
          {!collapsed && (
            <button type="button" onClick={toggle} className={iconBtn} aria-label="Collapse sidebar" title="Collapse">
              <ChevronsLeft className="h-4 w-4" />
            </button>
          )}
        </div>
        {collapsed && (
          <button type="button" onClick={toggle} className={cn(iconBtn, "mx-auto mb-3")} aria-label="Expand sidebar" title="Expand">
            <ChevronsRight className="h-4 w-4" />
          </button>
        )}
        <nav aria-label="Primary" className={cn("-mx-1 min-h-0 flex-1 px-1", collapsed ? "overflow-visible" : "no-scrollbar overflow-y-auto")}>
          <NavList collapsed={collapsed} idPrefix="desk" />
        </nav>
        <SidebarFooter collapsed={collapsed} />
      </motion.aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-1 border-b border-white/[0.06] bg-ink-900/90 pl-1 pr-3 backdrop-blur-xl md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white/80 outline-none hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-purple-light"
          aria-label="Open menu"
          aria-expanded={mobileOpen}
          aria-controls="mobile-drawer"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Link href="/" aria-label="DOOMARKET home" className="flex h-11 min-w-0 items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-purple-light">
          <Logo compact />
        </Link>
        <div className="ml-auto flex min-w-0 items-center">
          <WalletButton variant="compact" />
        </div>
      </header>

      {/* Mobile bottom tab bar */}
      <MobileTabBar onMore={() => setMobileOpen(true)} moreOpen={mobileOpen} />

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
              className="app-dark absolute inset-y-0 left-0 flex w-[84vw] max-w-[320px] flex-col border-r border-white/10 bg-ink-900 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]"
            >
              <div className="mb-5 flex items-center justify-between pl-2">
                <Link href="/" aria-label="DOOMARKET home" onClick={() => setMobileOpen(false)} className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-purple-light">
                  <Logo />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-white/60 outline-none hover:bg-white/5 hover:text-white focus-visible:ring-2 focus-visible:ring-purple-light"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav aria-label="All pages" className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
                <NavList collapsed={false} idPrefix="mob" onNavigate={() => setMobileOpen(false)} touch />
              </nav>
              <SidebarFooter collapsed={false} touch />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
