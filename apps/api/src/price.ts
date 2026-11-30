import { parseUnits } from "@doomarket/shared";

/** HYPE/USD (1e18-scaled) from Hyperliquid's public info API (allMids), cached 30s. */
export class PriceFeed {
  private cached: { v: bigint; at: number } | null = null;
  constructor(private override?: string) {}

  async hypeUsd(): Promise<bigint | null> {
    if (this.override) return parseUnits(this.override);
    if (this.cached && Date.now() - this.cached.at < 30_000) return this.cached.v;
    try {
      const res = await fetch("https://api.hyperliquid.xyz/info", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: "allMids" }),
        signal: AbortSignal.timeout(5000),
      });
      const mids = (await res.json()) as Record<string, string>;
      const raw = mids["HYPE"];
      if (!raw) return this.cached?.v ?? null;
      const [w, f = ""] = raw.split(".");
      const v = parseUnits(`${w}.${(f || "0").slice(0, 18)}`);
      this.cached = { v, at: Date.now() };
      return v;
    } catch {
      return this.cached?.v ?? null;
    }
  }

  setOverride(v: string | undefined) {
    this.override = v;
  }
}
