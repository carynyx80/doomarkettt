import { formatUnits } from "@doomarket/shared";

const SUBSCRIPT = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];
const toBig = (v: string | bigint | null | undefined): bigint => {
  if (v === null || v === undefined || v === "") return 0n;
  if (typeof v === "bigint") return v;
  try {
    return BigInt(v);
  } catch {
    return 0n;
  }
};

/** Add thousands separators to a plain decimal string ("1234567.5" -> "1,234,567.5"). */
function group(dec: string): string {
  const neg = dec.startsWith("-");
  const [w, f] = (neg ? dec.slice(1) : dec).split(".");
  const g = w.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${neg ? "-" : ""}${g}${f ? "." + f : ""}`;
}

/**
 * Compact a fixed-point bigint using integer math: 1234567n (dec=0) -> "1.23M".
 * Works on the whole-unit integer so no float math happens on wei.
 */
function compact(value: bigint, decimals: number, maxFrac: number): string {
  const neg = value < 0n;
  const v = neg ? -value : value;
  const base = 10n ** BigInt(decimals);
  const whole = v / base;
  const units: [bigint, string][] = [
    [10n ** 12n, "T"],
    [10n ** 9n, "B"],
    [10n ** 6n, "M"],
    [10n ** 3n, "K"],
  ];
  for (const [div, suffix] of units) {
    if (whole >= div) {
      // scale with 2 extra digits then trim
      const scaled = (v * 100n) / (div * base); // value in suffix units * 100
      const w = scaled / 100n;
      const frac = (scaled % 100n).toString().padStart(2, "0").slice(0, w >= 100n ? 0 : w >= 10n ? 1 : 2).replace(/0+$/, "");
      return `${neg ? "-" : ""}${w}${frac ? "." + frac : ""}${suffix}`;
    }
  }
  return `${neg ? "-" : ""}${group(formatUnits(v, decimals, maxFrac))}`;
}

/** HYPE amount from wei: "12.3456". Large values compact (12.3K). */
export function fmtHype(wei: string | bigint, maxFrac = 4): string {
  const v = toBig(wei);
  const abs = v < 0n ? -v : v;
  if (abs >= 100_000n * 10n ** 18n) return compact(v, 18, maxFrac);
  if (abs > 0n && abs < 10n ** BigInt(18 - maxFrac)) return v < 0n ? `-<${smallest(maxFrac)}` : `<${smallest(maxFrac)}`;
  return group(formatUnits(v, 18, maxFrac));
}
const smallest = (maxFrac: number) => (maxFrac <= 0 ? "1" : `0.${"0".repeat(maxFrac - 1)}1`);

/** Token amount from wei, compact K/M/B: "12.3M". */
export function fmtTokens(wei: string | bigint, maxFrac = 2): string {
  return compact(toBig(wei), 18, maxFrac);
}

/** USD from a 1e18-scaled string, compact: "$12.3K". Null -> "—". */
export function fmtUsd(scaled1e18: string | null | undefined): string {
  if (scaled1e18 === null || scaled1e18 === undefined || scaled1e18 === "") return "—";
  const v = toBig(scaled1e18);
  const neg = v < 0n;
  const abs = neg ? -v : v;
  const s = abs >= 1000n * 10n ** 18n ? compact(abs, 18, 2) : abs >= 10n ** 18n ? group(formatUnits(abs, 18, 2)) : formatUnits(abs, 18, 4);
  return `${neg ? "-" : ""}$${s}`;
}

/**
 * Price in HYPE from wei-per-token. Tiny values use subscript-zero notation
 * (0.0₅1234); others show ~4 significant figures.
 */
export function fmtPrice(wei: string | bigint): string {
  const v = toBig(wei);
  if (v === 0n) return "0";
  const neg = v < 0n;
  const abs = neg ? -v : v;
  const sign = neg ? "-" : "";
  if (abs >= 10n ** 18n) {
    return sign + group(formatUnits(abs, 18, abs >= 1000n * 10n ** 18n ? 2 : 4));
  }
  const frac = abs.toString().padStart(18, "0"); // 18 fractional digits
  const zeros = frac.length - frac.replace(/^0+/, "").length;
  const sig = frac.slice(zeros, zeros + 4).replace(/0+$/, "") || "0";
  if (zeros >= 4) {
    const sub = String(zeros)
      .split("")
      .map((d) => SUBSCRIPT[Number(d)])
      .join("");
    return `${sign}0.0${sub}${sig}`;
  }
  return `${sign}0.${"0".repeat(zeros)}${sig}`;
}

/** Basis points -> "+12.34%" (signed). */
export function fmtPct(bps: number): string {
  if (!Number.isFinite(bps)) return "0.00%";
  const sign = bps > 0 ? "+" : bps < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(bps));
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}%`;
}

export function shortAddr(addr?: string | null, chars = 4): string {
  if (!addr) return "";
  if (addr.length <= 2 + chars * 2) return addr;
  return `${addr.slice(0, 2 + chars)}…${addr.slice(-chars)}`;
}

export function timeAgo(iso: string | number | Date): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 0) {
    const f = -s;
    if (f < 60) return `in ${f}s`;
    if (f < 3600) return `in ${Math.round(f / 60)}m`;
    if (f < 86400) return `in ${Math.round(f / 3600)}h`;
    return `in ${Math.round(f / 86400)}d`;
  }
  if (s < 5) return "just now";
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(t).toLocaleDateString();
}
