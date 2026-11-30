"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Flame, GraduationCap, Rocket, Search, Sparkles, X, Zap } from "lucide-react";
import { Tabs } from "@/components/ui";
import { useTokens, type TokensTab } from "@/lib/hooks";
import { Empty } from "@/components/app/bits";
import { TokenCard, TokenCardSkeleton } from "@/components/app/TokenCard";

const TABS: { value: TokensTab; label: React.ReactNode }[] = [
  { value: "trending", label: <span className="inline-flex items-center gap-1.5"><Flame className="h-3.5 w-3.5" />Trending</span> },
  { value: "new", label: <span className="inline-flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5" />New</span> },
  { value: "graduating", label: <span className="inline-flex items-center gap-1.5"><Zap className="h-3.5 w-3.5" />About to graduate</span> },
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
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-6 flex flex-col gap-4 sm:mb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">Explore</h1>
          <p className="mt-1.5 text-sm text-white/50">Every price is public. Every wallet is <span className="redacted-bar select-none text-white/60">████████</span>.</p>
        </div>
        <Link
          href="/launch"
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-purple px-4 py-2.5 text-sm font-semibold text-white shadow-glow transition hover:shadow-glow-lg lg:self-auto"
        >
          <Rocket className="h-4 w-4" /> Launch a token
        </Link>
      </motion.div>

      <div className="sticky top-0 z-10 -mx-4 mb-5 flex flex-col gap-3 bg-ink/80 px-4 py-3 backdrop-blur-md sm:mx-0 sm:rounded-2xl sm:px-0 md:flex-row md:items-center md:justify-between">
        <Tabs items={TABS} value={tab} onChange={setTab} />
        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value.slice(0, 40))}
            placeholder="Search name or ticker"
            className="w-full rounded-xl border border-white/[0.08] bg-ink-800 py-2.5 pl-9 pr-9 text-sm text-white placeholder:text-white/30 outline-none transition focus:border-purple/60 focus:shadow-[0_0_0_3px_rgba(124,58,237,0.18)]"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white" aria-label="Clear search">
              <X className="h-4 w-4" />
            </button>
          )}
          {isFetching && !isLoading && <span className="absolute -bottom-0.5 left-3 right-3 h-px animate-pulse bg-purple/70" />}
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <TokenCardSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <Empty title="The dark is unreachable" body="We couldn't load tokens. Check your connection.">
          <button onClick={() => void refetch()} className="rounded-xl border border-white/10 px-4 py-2 text-sm text-white/80 hover:text-white">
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
            <Link href="/launch" className="inline-flex items-center gap-2 rounded-xl bg-purple px-4 py-2 text-sm font-medium text-white shadow-glow">
              <Rocket className="h-4 w-4" /> Launch a token
            </Link>
          )}
        </Empty>
      ) : (
        <motion.div layout className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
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
