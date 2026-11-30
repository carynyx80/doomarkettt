"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Flame, GraduationCap, Rocket, Search, Sparkles, X, Zap } from "lucide-react";
import { Tabs } from "@/components/ui";
import type { TabItem } from "@/components/ui/Tabs";
import { useTokens, type TokensTab } from "@/lib/hooks";
import { Empty } from "@/components/app/bits";
import { TokenCard, TokenCardSkeleton } from "@/components/app/TokenCard";

const TABS: TabItem<TokensTab>[] = [
  { value: "trending", label: <span className="inline-flex items-center gap-1.5"><Flame className="h-3.5 w-3.5" />Trending</span> },
  { value: "new", label: <span className="inline-flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5" />New</span> },
  { value: "graduating", label: <span className="inline-flex items-center gap-1.5"><Zap className="h-3.5 w-3.5" />About to graduate</span>, shortLabel: <span className="inline-flex items-center gap-1.5"><Zap className="h-3.5 w-3.5" />Graduating</span> },
  { value: "graduated", label: <span className="inline-flex items-center gap-1.5"><GraduationCap className="h-3.5 w-3.5" />Graduated</span> },
];

function useDebounced<T>(v: T, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const id = setTimeout(() => setD(v), ms);
    return () => clearTimeout(id);
  }, [v, ms]);
  return d;
}

export default function ExplorePage() {
  const [tab, setTab] = useState<TokensTab>("trending");
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim());
  const { data, isLoading, isError, isFetching, refetch } = useTokens(tab, q);

  const tokens = data?.tokens ?? [];

  return (
    <div className="mx-auto w-full max-w-7xl">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-4 flex flex-col gap-4 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight text-white sm:text-4xl">Explore</h1>
          <p className="mt-1.5 text-sm text-white/50">Every price is public. Every wallet is <span className="redacted-bar select-none text-white/60">████████</span>.</p>
        </div>
        <Link
          href="/launch"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl bg-purple px-4 text-sm font-semibold text-white shadow-glow transition hover:shadow-glow-lg sm:self-auto"
        >
          <Rocket className="h-4 w-4" /> Launch a token
        </Link>
      </motion.div>

      <div className="sticky top-[var(--app-topbar-h,0px)] z-20 -mx-[var(--app-gutter,16px)] mb-4 flex flex-col gap-2.5 border-b border-white/[0.04] bg-ink/85 px-[var(--app-gutter,16px)] py-3 backdrop-blur-md sm:mb-5 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
        <Tabs items={TABS} value={tab} onChange={setTab} aria-label="Token lists" className="min-w-0 max-w-full self-start" />
        <div className="relative w-full lg:w-72 lg:shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value.slice(0, 40))}
            placeholder="Search name or ticker"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            aria-label="Search tokens"
            className="h-11 w-full rounded-xl border border-white/[0.08] bg-ink-800 pl-9 pr-11 text-base text-white sm:text-sm [&::-webkit-search-cancel-button]:hidden placeholder:text-white/30 outline-none transition focus:border-purple/60 focus:shadow-[0_0_0_3px_rgba(124,58,237,0.18)]"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-0.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-white/40 hover:text-white" aria-label="Clear search">
              <X className="h-4 w-4" />
            </button>
          )}
          {isFetching && !isLoading && <span className="absolute -bottom-0.5 left-3 right-3 h-px animate-pulse bg-purple/70" />}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <TokenCardSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <Empty title="The dark is unreachable" body="We couldn't load tokens. Check your connection.">
          <button onClick={() => void refetch()} className="min-h-[44px] rounded-xl border border-white/10 px-4 text-sm text-white/80 hover:text-white">
            Retry
          </button>
        </Empty>
      ) : tokens.length === 0 ? (
        <Empty
          icon={<Search className="h-6 w-6" />}
          title={q ? `Nothing matches “${q}”` : tab === "graduated" ? "No graduates yet" : tab === "graduating" ? "Nothing close to graduation" : "No tokens yet"}
          body={q ? "Try another name or ticker." : "Be the first to launch in the dark."}
        >
          {!q && (
            <Link href="/launch" className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-purple px-4 text-sm font-medium text-white shadow-glow">
              <Rocket className="h-4 w-4" /> Launch a token
            </Link>
          )}
        </Empty>
      ) : (
        <motion.div layout className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          <AnimatePresence mode="popLayout">
            {tokens.map((t, i) => (
              <TokenCard key={t.id} t={t} hypeUsd={data?.hypeUsd} index={i} />
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}
