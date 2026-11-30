"use client";

import { useEffect, useState } from "react";

/**
 * Subscribe to a media query. Returns `null` until mounted (server render and
 * first client render), so callers can avoid hydration mismatches.
 */
export function useMediaQuery(query: string): boolean | null {
  const [matches, setMatches] = useState<boolean | null>(null);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const on = () => setMatches(mql.matches);
    on();
    mql.addEventListener("change", on);
    return () => mql.removeEventListener("change", on);
  }, [query]);
  return matches;
}
