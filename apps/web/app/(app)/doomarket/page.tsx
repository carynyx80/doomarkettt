import type { Metadata } from "next";
import { Coins, Lock, Sparkles, Vote } from "lucide-react";
import { PageHeader } from "@/components/content/PageHeader";

export const metadata: Metadata = { title: "$DOOMARKET" };

const IDEAS = [
  { icon: Sparkles, title: "Fee discounts", body: "Explored: reduced launch and trade fees for holders." },
  { icon: Lock, title: "Early access", body: "Explored: priority access to new privacy features and stealth tooling." },
  { icon: Vote, title: "Governance", body: "Explored: a voice in platform parameters such as anti-sniper settings and graduation targets." },
];

export default function DoomarketTokenPage() {
  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader eyebrow="Coming soon" title={<>$DOOMARKET</>}>
        The platform token for DOOMARKET is in development. No token has been issued yet — any token claiming to be $DOOMARKET today is not ours.
      </PageHeader>

      <div className="relative mb-8 overflow-hidden rounded-3xl border border-purple/30 bg-ink-800 p-6 sm:mb-10 sm:p-10">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-purple/40 blur-[90px]" />
        <Coins className="relative h-10 w-10 text-purple-light" />
        <p className="relative mt-4 max-w-xl font-display text-xl font-bold leading-snug sm:text-2xl">Utility first. Details when they&apos;re final.</p>
        <p className="relative mt-3 max-w-xl text-sm leading-relaxed text-white/60">
          We&apos;ll publish the full design — supply, distribution and utility — before anything goes live. Official announcements will only come through the links in our
          footer and this page.
        </p>
      </div>

      <h2 className="mb-3 font-display text-lg font-bold sm:mb-4 sm:text-xl">Utility under consideration</h2>
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {IDEAS.map((i) => (
          <div key={i.title} className="rounded-2xl border border-white/[0.06] bg-ink-800 p-5">
            <i.icon className="mb-3 h-5 w-5 text-purple-light" />
            <h3 className="font-semibold">{i.title}</h3>
            <p className="mt-1.5 text-sm text-white/55">{i.body}</p>
          </div>
        ))}
      </div>

      <p className="mt-8 max-w-2xl sm:mt-10 text-xs leading-relaxed text-white/40">
        This page is informational only. Plans may change or not happen. Nothing here is an offer, a solicitation, or a promise of value, returns or listings, and nothing here is
        financial advice.
      </p>
    </div>
  );
}
