import type { ReactNode } from "react";
import { Sidebar } from "@/components/sidebar/Sidebar";
import { LivePrices } from "@/components/shell/LivePrices";
import { PageTransition } from "@/components/shell/PageTransition";
import { WrongNetworkBanner } from "@/components/shell/WrongNetworkBanner";

/**
 * Dark app shell. `.app-shell` exposes layout CSS vars for pages:
 *   --app-topbar-h    sticky mobile top bar height (0 at md+)
 *   --app-bottomnav-h fixed mobile bottom tab bar height incl. safe area (0 at md+)
 *   --app-gutter      horizontal page padding (16px mobile, 24px sm, 32px lg)
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="app-dark app-shell min-h-[100dvh] md:flex">
      <a
        href="#main"
        className="sr-only z-[100] rounded-lg bg-purple px-3 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      <LivePrices />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <WrongNetworkBanner />
        <main
          id="main"
          tabIndex={-1}
          className="relative min-w-0 flex-1 px-[var(--app-gutter)] pb-[calc(var(--app-bottomnav-h)+2rem)] pt-5 outline-none sm:pt-6 md:pb-16 lg:pt-8"
        >
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
    </div>
  );
}
