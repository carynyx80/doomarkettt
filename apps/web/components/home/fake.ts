/** Deterministic fake data for marketing visuals (stable across SSR/CSR). */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HEX = "0123456789abcdef";
export function fakeAddr(r: () => number): string {
  let s = "0x";
  for (let i = 0; i < 40; i++) s += HEX[(r() * 16) | 0];
  return s;
}
export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export interface FakeTrade {
  time: string;
  wallet: string;
  side: "buy" | "sell";
  size: string;
  token: string;
}

const TICKERS = ["$GHOST", "$VEIL", "$NOIR", "$SHADE", "$UMBRA", "$ECLPS", "$HUSH", "$MOTH"];

export function fakeTrades(n: number, seed = 7): FakeTrade[] {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => {
    const side = r() > 0.32 ? "buy" : "sell";
    const size = (r() * (r() > 0.85 ? 480 : 42) + 0.5).toFixed(2);
    return { time: `${(i * 7 + 3) % 60}s`, wallet: short(fakeAddr(r)), side, size, token: TICKERS[(r() * TICKERS.length) | 0] };
  });
}
