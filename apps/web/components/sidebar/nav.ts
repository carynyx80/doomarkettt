import { ArrowLeftRight, BookOpen, Compass, Coins, HelpCircle, Rocket, Shield, Trophy, Wallet, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** extra path prefixes that should mark this item active */
  match?: string[];
  admin?: boolean;
}

export const NAV: NavItem[] = [
  { href: "/app", label: "Explore", icon: Compass, match: ["/token", "/tokens"] },
  { href: "/launch", label: "Launch", icon: Rocket },
  { href: "/portfolio", label: "Portfolio", icon: Wallet },
  { href: "/wallet", label: "Deposit / Withdraw", icon: ArrowLeftRight },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/how-it-works", label: "How it works", icon: HelpCircle },
  { href: "/docs", label: "Docs", icon: BookOpen },
  { href: "/doomarket", label: "$DOOMARKET", icon: Coins },
  { href: "/admin", label: "Admin", icon: Shield, admin: true },
];

export function isActive(pathname: string, item: NavItem): boolean {
  const prefixes = [item.href, ...(item.match ?? [])];
  return prefixes.some((p) => pathname === p || pathname.startsWith(p + "/"));
}
