"use client";

import { useLivePrices } from "@/lib/hooks";

/** Mount once to keep cached token data fresh from the "prices" websocket. */
export function LivePrices() {
  useLivePrices();
  return null;
}
