import type { Metadata } from "next";
import { ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/content/PageHeader";
import { ContractCard } from "@/components/content/ContractCard";
import { DOOM_CA, DOOM_TICKER } from "@/lib/token";
import { explorerAddr } from "@/lib/chain";

export const metadata: Metadata = { title: DOOM_TICKER };

const FACTS = [
  { label: "Network", value: "Elysium (chain 99901)" },
  { label: "Ticker", value: "DOOM" },
  { label: "Decimals", value: "18" },
  { label: "Supply", value: "~1,000,000,000" },
];

export default function DoomarketTokenPage() {
  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader eyebrow="Live on Elysium" title={DOOM_TICKER}>
        The Doomarket token, live on Elysium.
      </PageHeader>

      <ContractCard address={DOOM_CA} explorerHref={explorerAddr(DOOM_CA)} />

      <h2 className="mb-3 font-display text-lg font-bold sm:mb-4 sm:text-xl">Token facts</h2>
      <dl className="grid gap-3 min-[480px]:grid-cols-2 sm:gap-4">
        {FACTS.map((f) => (
          <div key={f.label} className="rounded-2xl border border-white/[0.06] bg-ink-800 p-5">
            <dt className="text-xs font-bold uppercase tracking-[0.15em] text-white/45">{f.label}</dt>
            <dd className="mt-1.5 break-words font-semibold">{f.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 flex gap-3 rounded-2xl border border-white/[0.06] bg-ink-800 p-5 sm:mt-10">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-purple-light" />
        <div>
          <h3 className="font-semibold">Verify the CA</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-white/55">
            Always check that the contract address matches the one on this page before buying. Scammers post fake contract addresses that look similar.
          </p>
        </div>
      </div>

      <p className="mt-8 max-w-2xl text-xs leading-relaxed text-white/40 sm:mt-10">
        This page is informational only. Nothing here is an offer, a solicitation, or a promise of value, returns or listings, and nothing here is financial advice.
      </p>
    </div>
  );
}
