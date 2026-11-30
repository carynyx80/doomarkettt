"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDownToLine, ArrowUpFromLine, GraduationCap, Plus, Rocket } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { LogoMark } from "@/components/brand/LogoMark";
import { XLink } from "@/components/brand/XLogo";
import { cn } from "@/lib/cn";
import { DOOM_TICKER } from "@/lib/token";
import { ContractAddress } from "./ContractAddress";
import { EnterAppButton } from "./EnterAppButton";

function Reveal({ children, delay = 0, className, as = "div" }: { children: React.ReactNode; delay?: number; className?: string; as?: "div" | "li" }) {
  const reduce = useReducedMotion();
  const Comp = as === "li" ? motion.li : motion.div;
  return (
    <Comp
      className={className}
      initial={reduce ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Comp>
  );
}

export function HomeNav() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 sm:px-6">
      <div className="mx-auto mt-3 flex max-w-6xl items-center justify-between rounded-full border border-black/[0.06] bg-white/80 py-1 pl-3 pr-1 shadow-[0_8px_30px_rgba(10,10,11,0.05)] backdrop-blur-md sm:pl-4 sm:pr-1.5">
        <Link href="/" className="flex min-h-[44px] items-center gap-2" aria-label="DOOMARKET home">
          <LogoMark className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" />
          <span className="whitespace-nowrap font-display text-sm font-extrabold tracking-tight sm:text-base">DOOMARKET</span>
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-semibold text-black/60 md:flex" aria-label="Marketing">
          <a href="#how" className="inline-flex min-h-[44px] items-center hover:text-ink">
            How it works
          </a>
          <a href="#token" className="inline-flex min-h-[44px] items-center hover:text-ink">
            $DOOM
          </a>
          <a href="#faq" className="inline-flex min-h-[44px] items-center hover:text-ink">
            FAQ
          </a>
        </nav>
        <div className="flex items-center gap-1">
          <XLink className="grid h-11 w-11 place-items-center rounded-full text-ink hover:bg-black/[0.06] hover:text-purple" />
          <Link href="/app" className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full bg-ink px-3.5 text-xs font-bold text-white transition-colors hover:bg-purple sm:px-5 sm:text-sm">
            Enter App
          </Link>
        </div>
      </div>
    </header>
  );
}

const STEPS = [
  { icon: ArrowDownToLine, title: "Deposit", body: "Send HYPE from any wallet. It lands in your private balance." },
  { icon: Rocket, title: "Launch or buy privately", body: "Trade the curve with no wallet or size on the public feed." },
  { icon: GraduationCap, title: "Graduate", body: "At the target, the token auto-deploys and pairs on a DEX." },
  { icon: ArrowUpFromLine, title: "Withdraw", body: "Cash out to any wallet you control. Not just the one you came from." },
];

export function HowItWorks() {
  return (
    <section id="how" className="relative z-10 scroll-mt-20 px-4 py-16 sm:px-6 sm:py-24 lg:py-28">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <div className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-purple">How it works</div>
          <h2 className="max-w-3xl font-display text-3xl font-black leading-[1.02] tracking-tight sm:text-5xl">Four steps. Zero exposure.</h2>
        </Reveal>
        <ol className="mt-8 grid gap-3 sm:mt-12 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 0.08} className="list-none">
              <div className="group relative h-full rounded-3xl border border-black/[0.07] bg-white p-5 transition-all sm:p-6 hover:-translate-y-1 hover:border-purple/30 hover:shadow-[0_20px_50px_rgba(124,58,237,0.12)]">
                <div className="mb-4 flex items-center justify-between sm:mb-8">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-white transition-colors group-hover:bg-purple">
                    <s.icon className="h-5 w-5" />
                  </span>
                  <span className="font-display text-4xl font-black text-black/[0.06]">{i + 1}</span>
                </div>
                <h3 className="font-display text-lg font-black">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-black/55">{s.body}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function TokenSection() {
  return (
    <section id="token" className="relative z-10 scroll-mt-20 px-4 pb-16 sm:px-6 sm:pb-24 lg:pb-28">
      <Reveal className="mx-auto max-w-6xl">
        <div className="relative overflow-hidden rounded-[2rem] bg-ink px-5 py-10 text-white sm:rounded-[2.5rem] sm:px-10 sm:py-16 lg:px-14 lg:py-20">
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-[280px] w-[280px] rounded-full opacity-70 blur-[56px] sm:h-[420px] sm:w-[420px] sm:blur-[80px]"
            style={{ background: "radial-gradient(circle, #7C3AED, transparent 70%)" }}
            aria-hidden="true"
          />
          <div className="relative grid items-center gap-8 sm:gap-10 md:grid-cols-[1.3fr_1fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-purple/40 bg-purple/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-purple-light">
                <span className="h-1.5 w-1.5 rounded-full bg-up" aria-hidden="true" />
                Live on Elysium
              </span>
              <h2 className="mt-5 font-display text-[clamp(1.75rem,8.5vw,3.75rem)] font-black leading-none md:text-[clamp(2rem,4.6vw,3.75rem)] tracking-tight">{DOOM_TICKER}</h2>
              <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-white/60 sm:text-base">
                {DOOM_TICKER} is the DOOMARKET token, live on Elysium. ~1B supply, 18 decimals. Always check the contract address below before you trade. Not financial advice.
              </p>
              <div className="mt-6 max-w-full">
                <ContractAddress variant="dark" />
              </div>
              <Link
                href="/doomarket"
                className="mt-7 inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold hover:border-purple-light hover:text-purple-light"
              >
                Read more
              </Link>
            </div>
            <div className="flex justify-center">
              <div className="relative flex h-40 w-40 items-center justify-center rounded-full border border-white/10 bg-gradient-to-br from-purple/50 to-transparent shadow-glow-lg sm:h-52 sm:w-52 lg:h-60 lg:w-60">
                <div className="absolute inset-4 animate-[spin_24s_linear_infinite] rounded-full border border-dashed border-purple-light/30" />
                <span className="font-display text-3xl font-black tracking-tight sm:text-4xl">
                  DOOM<span className="text-purple-light">.</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

const FAQS = [
  {
    q: "How is DOOMARKET private if it runs on a blockchain?",
    a: "Deposits and withdrawals are on-chain, but trading on the bonding curve settles in DOOMARKET's internal ledger. The public only sees token-level data (price, market cap, holders) and an anonymous feed of buy/sell events, with no wallets and no sizes.",
  },
  {
    q: "What chain is it on?",
    a: "Elysium, Kinetiq's network in the Hyperliquid ecosystem. You deposit and withdraw HYPE.",
  },
  {
    q: "What happens when a token graduates?",
    a: "When it reaches the graduation market cap, the token contract is deployed and liquidity is seeded on a DEX automatically. You can then withdraw your tokens to any wallet.",
  },
  {
    q: "Can I withdraw to a different wallet than I deposited from?",
    a: "Yes. Sign a withdrawal request with your connected wallet and choose any destination address.",
  },
  {
    q: "How do you stop snipers?",
    a: "There is no public order flow to front-run, stealth launches stay invisible until they go live, and buys are capped per wallet during the opening window.",
  },
  {
    q: "What are the fees?",
    a: "A flat launch fee and a small per-trade fee, part of which goes to the token creator. Current values are shown in the app before you confirm anything.",
  },
];

export function FAQ() {
  const [open, setOpen] = useState<number | null>(0);
  const reduce = useReducedMotion();
  const base = useId();
  return (
    <section id="faq" className="relative z-10 scroll-mt-20 border-t border-black/[0.06] bg-paper-off px-4 py-16 sm:px-6 sm:py-24 lg:py-28">
      <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-[1fr_1.6fr] md:gap-10">
        <Reveal>
          <div className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-purple">FAQ</div>
          <h2 className="font-display text-3xl font-black leading-[1.02] tracking-tight sm:text-5xl">Questions, answered.</h2>
        </Reveal>
        <div className="divide-y divide-black/[0.08] border-y border-black/[0.08]">
          {FAQS.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q}>
                <h3>
                  <button
                    id={`${base}-q${i}`}
                    aria-expanded={isOpen}
                    aria-controls={`${base}-a${i}`}
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="flex min-h-[44px] w-full items-center justify-between gap-4 py-4 text-left text-[15px] font-bold leading-snug sm:py-5 sm:text-lg"
                  >
                    {f.q}
                    <Plus className={cn("h-5 w-5 shrink-0 transition-transform duration-300", isOpen && "rotate-45 text-purple")} />
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={`${base}-a${i}`}
                      role="region"
                      aria-labelledby={`${base}-q${i}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: reduce ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="pb-5 pr-2 text-[15px] leading-relaxed text-black/60 sm:pr-8">{f.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function FinalCTA() {
  return (
    <section className="relative z-10 overflow-hidden px-4 py-20 text-center sm:px-6 sm:py-28 lg:py-32">
      <Reveal>
        <h2 className="font-display font-black leading-[0.9] tracking-tightest" style={{ fontSize: "clamp(2.5rem, 8vw, 7rem)" }}>
          Go dark<span className="text-purple">.</span>
        </h2>
        <p className="mx-auto mt-5 max-w-md text-black/55">Launch or trade without putting your wallet on display.</p>
        <div className="mt-8 sm:mt-10">
          <EnterAppButton />
        </div>
      </Reveal>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="relative z-10 bg-ink px-4 pb-10 pt-12 text-white sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <LogoMark variant="tile" className="h-10 w-10" />
          <div>
            <div className="font-display font-extrabold">DOOMARKET</div>
            <div className="text-xs text-white/45">Launch in the dark.</div>
          </div>
        </div>
        <nav className="-my-2 flex flex-wrap gap-x-6 text-sm text-white/60" aria-label="Footer">
          <Link href="/app" className="inline-flex min-h-[44px] items-center hover:text-white">
            App
          </Link>
          <Link href="/docs" className="inline-flex min-h-[44px] items-center hover:text-white">
            Docs
          </Link>
          <Link href="/how-it-works" className="inline-flex min-h-[44px] items-center hover:text-white">
            How it works
          </Link>
          <XLink showHandle className="min-h-[44px] hover:text-white" />
        </nav>
        <div className="flex items-center gap-2 text-xs font-semibold text-white/45">
          <span className="h-1.5 w-1.5 rounded-full bg-purple-light" />
          Built on Elysium
        </div>
      </div>
      <div className="mx-auto mt-10 max-w-6xl border-t border-white/[0.06] pt-6 text-[11px] leading-relaxed text-white/35">
        Tokens launched on DOOMARKET are highly speculative. Nothing on this site is financial advice. © {new Date().getFullYear()} DOOMARKET.
      </div>
    </footer>
  );
}
