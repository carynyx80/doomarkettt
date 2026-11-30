import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownToLine, EyeOff, GraduationCap, Rocket, ArrowUpFromLine, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/content/PageHeader";

export const metadata: Metadata = { title: "How it works" };

const STEPS = [
  {
    icon: ArrowDownToLine,
    title: "Deposit",
    body: "Send HYPE from any wallet to the DOOMARKET vault on Elysium. Once confirmed, it is credited to your private in-app balance. Nobody on the public feed can link that deposit to what you buy next.",
  },
  {
    icon: Rocket,
    title: "Launch or buy privately",
    body: "Launch a token in seconds — optionally as a stealth launch that only goes live at a time you choose. Trades settle against the bonding curve inside DOOMARKET's ledger, so wallets and sizes are never published.",
  },
  {
    icon: GraduationCap,
    title: "Graduate",
    body: "When a token's market cap hits the graduation target, the curve closes and liquidity is seeded on a DEX automatically. Holders keep their balances; the contract and pool address become public.",
  },
  {
    icon: ArrowUpFromLine,
    title: "Withdraw to any wallet",
    body: "Withdraw HYPE or graduated tokens to any address you sign for — it doesn't have to be the wallet you deposited from.",
  },
];

const PRIVACY = [
  { title: "What the public sees", items: ["Token name, ticker, image and socials", "Price, market cap, curve progress", "Holder count and aggregate volume", "Anonymous feed: token + buy/sell + time"] },
  { title: "What stays hidden", items: ["Which wallet bought or sold", "Trade sizes", "Individual balances and PnL", "Which deposit funded which trade"] },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader eyebrow="How it works" title={<>Four steps. Zero exposure.</>}>
        DOOMARKET is a launchpad where the order flow stays dark until a token graduates. Here&apos;s the full lifecycle.
      </PageHeader>

      <ol className="grid gap-3 sm:gap-4 md:grid-cols-2">
        {STEPS.map((s, i) => (
          <li key={s.title} className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-ink-800 p-5 sm:p-6">
            <span className="absolute right-4 top-3 font-display text-4xl font-black tabular-nums text-white/[0.05] sm:right-5 sm:top-4 sm:text-5xl" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
            <s.icon className="mb-4 h-6 w-6 text-purple-light" />
            <h2 className="font-display text-lg font-bold sm:text-xl">{s.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/60">{s.body}</p>
          </li>
        ))}
      </ol>

      <section className="mt-10 sm:mt-14">
        <h2 className="mb-4 flex items-center gap-2 font-display text-xl font-bold sm:mb-5 sm:text-2xl">
          <EyeOff className="h-5 w-5 shrink-0 text-purple-light sm:h-6 sm:w-6" /> Privacy model
        </h2>
        <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
          {PRIVACY.map((col) => (
            <div key={col.title} className="rounded-2xl border border-white/[0.06] bg-ink-800 p-5 sm:p-6">
              <h3 className="mb-3 font-semibold">{col.title}</h3>
              <ul className="space-y-2 text-sm text-white/60">
                {col.items.map((it) => (
                  <li key={it} className="flex gap-2">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-purple-light" />
                    {it}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10 rounded-2xl border border-purple/30 bg-gradient-to-br from-purple/15 to-transparent p-5 sm:mt-14 sm:p-8">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold">
          <ShieldCheck className="h-5 w-5 text-purple-light" /> Anti-sniper window
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/60">
          For the first minutes after a token goes live, per-wallet buys are capped. Combined with hidden order flow, there is nothing for bots to front-run.
        </p>
        <div className="mt-5 grid gap-2 sm:flex sm:flex-wrap sm:gap-3">
          <Link href="/launch" className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-purple px-4 text-sm font-semibold shadow-glow hover:bg-[#6D28D9]">
            Launch a token
          </Link>
          <Link href="/docs" className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/15 px-4 text-sm font-semibold hover:border-purple-light hover:text-purple-light">
            Read the docs
          </Link>
        </div>
      </section>
    </div>
  );
}
