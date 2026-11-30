import type { Metadata, Viewport } from "next";
import { Geist_Mono, Manrope, Unbounded } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const display = Unbounded({ subsets: ["latin"], weight: ["400", "600", "700", "800", "900"], variable: "--font-display", display: "swap" });
const ui = Manrope({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-ui", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "DOOMARKET — Launch in the dark.", template: "%s · DOOMARKET" },
  description: "The private token launchpad on Elysium. Hidden buyers, zero snipers, stealth launches, auto-graduation to DEX.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  openGraph: { title: "DOOMARKET — Launch in the dark.", description: "The private token launchpad on Elysium.", type: "website" },
  twitter: { card: "summary_large_image", title: "DOOMARKET — Launch in the dark.", site: "@doomarketxyzzz", creator: "@doomarketxyzzz" },
};

export const viewport: Viewport = {
  themeColor: "#0A0A0B",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${ui.variable} ${mono.variable}`} suppressHydrationWarning>
      <body className="grain min-h-screen" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
