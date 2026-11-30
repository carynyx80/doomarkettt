import type { ReactNode } from "react";
import { Sidebar } from "@/components/sidebar/Sidebar";
import { LivePrices } from "@/components/shell/LivePrices";
import { PageTransition } from "@/components/shell/PageTransition";
import { WrongNetworkBanner } from "@/components/shell/WrongNetworkBanner";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="app-dark min-h-[100dvh] md:flex">
      <LivePrices />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <WrongNetworkBanner />
        <main className="relative min-w-0 flex-1 px-4 pb-16 pt-6 sm:px-6 lg:px-10">
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
    </div>
  );
}
