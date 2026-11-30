import type { Metadata } from "next";
import { PageHeader } from "@/components/content/PageHeader";

export const metadata: Metadata = { title: "Docs" };

const SECTIONS: { id: string; title: string; body: React.ReactNode }[] = [
  {
    id: "overview",
    title: "Overview",
    body: (
      <p>
        DOOMARKET is a private token launchpad on Elysium. Trading happens against a bonding curve held in an off-chain ledger, so individual trades are never broadcast. When a
        token reaches its graduation target it is deployed on-chain and paired on a DEX.
      </p>
    ),
  },
  {
    id: "wallets",
    title: "Wallets & sign-in",
    body: (
      <p>
        Connect MetaMask, Rabby, Coinbase Wallet or any WalletConnect wallet, then sign a gasless Sign-In with Ethereum message. Your session is stored in a secure, http-only cookie
        for 7 days.
      </p>
    ),
  },
  {
    id: "deposits",
    title: "Deposits",
    body: (
      <p>
        Deposit HYPE by sending it to the company vault address shown on the Deposit page, from the wallet you signed in with. Deposits are credited after the required block
        confirmations.
      </p>
    ),
  },
  {
    id: "curve",
    title: "Bonding curve",
    body: (
      <>
        <p>Every launch has a fixed 1,000,000,000 supply: 800M are sold along the curve and 200M are reserved for DEX liquidity at graduation.</p>
        <p className="mt-3">
          The curve is a constant-product curve with virtual reserves (100 HYPE × 1.073B tokens at start). Price rises as tokens are bought and falls as they are sold. Quotes
          include the trade fee, and every trade takes a minimum-out so you&apos;re protected from slippage.
        </p>
      </>
    ),
  },
  {
    id: "stealth",
    title: "Stealth launches",
    body: <p>Creators can schedule a launch up to 7 days ahead. Until then the token is invisible to everyone except the creator, who can preview it from their portfolio.</p>,
  },
  {
    id: "graduation",
    title: "Graduation",
    body: (
      <p>
        When a token&apos;s market cap reaches the graduation target, the curve closes, the token contract is deployed, and liquidity is seeded on a DEX. Holders can then
        withdraw their tokens to any wallet.
      </p>
    ),
  },
  {
    id: "withdrawals",
    title: "Withdrawals",
    body: (
      <p>
        Withdraw HYPE or graduated tokens to any destination by signing an EIP-712 withdrawal request. Large withdrawals may be held for manual review before broadcast.
      </p>
    ),
  },
  {
    id: "fees",
    title: "Fees",
    body: <p>A flat launch fee applies to new tokens and a small percentage fee applies to each trade, part of which goes to the token creator. Current values are shown in the Launch and trade panels.</p>,
  },
  {
    id: "paper",
    title: "Paper mode",
    body: <p>When the platform is in paper mode, balances are simulated and no real funds move. A PAPER MODE badge is shown in the sidebar.</p>,
  },
  {
    id: "risks",
    title: "Risks",
    body: (
      <p>
        Newly launched tokens are highly speculative and can lose all value. Privacy features protect trade information from the public; they do not protect against market risk.
        Only trade what you can afford to lose. Nothing on DOOMARKET is financial advice.
      </p>
    ),
  },
];

export default function DocsPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader eyebrow="Docs" title="Documentation">
        Everything you need to launch, trade and withdraw on DOOMARKET.
      </PageHeader>
      <div className="grid gap-10 lg:grid-cols-[200px_1fr]">
        <nav className="hidden lg:block" aria-label="Docs sections">
          <ul className="sticky top-6 space-y-1 text-sm">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="block rounded-lg px-3 py-1.5 text-white/55 hover:bg-white/[0.04] hover:text-white">
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="space-y-10">
          {SECTIONS.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-20">
              <h2 className="mb-3 font-display text-xl font-bold">{s.title}</h2>
              <div className="max-w-2xl text-[15px] leading-relaxed text-white/65">{s.body}</div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
