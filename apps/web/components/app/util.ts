import { formatUnits, parseUnits } from "@doomarket/shared";

/** Wei string -> JS number. ONLY for display (charts); never for math that hits the API. */
export function weiToNumber(wei: string | bigint | null | undefined, decimals = 18): number {
  if (wei === null || wei === undefined || wei === "") return 0;
  try {
    return Number(formatUnits(BigInt(wei), decimals, 18));
  } catch {
    return 0;
  }
}

/** Safe decimal string -> wei bigint (null when invalid/empty). */
export function toWei(value: string, decimals = 18): bigint | null {
  const v = value.trim();
  if (!v) return null;
  try {
    return parseUnits(v.startsWith(".") ? `0${v}` : v.endsWith(".") ? v.slice(0, -1) : v, decimals);
  } catch {
    return null;
  }
}

/** Keep only a valid partial decimal in an input. */
export function cleanDecimal(v: string, maxFrac = 18): string {
  let s = v.replace(/,/g, ".").replace(/[^\d.]/g, "");
  const i = s.indexOf(".");
  if (i >= 0) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, "").slice(0, maxFrac);
  return s;
}

export const big = (v: string | null | undefined): bigint => {
  try {
    return v ? BigInt(v) : 0n;
  } catch {
    return 0n;
  }
};

export const errMsg = (e: unknown): string => (e instanceof Error ? e.message : typeof e === "string" ? e : "Something went wrong");

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export const isAddress = (a: string) => /^0x[a-fA-F0-9]{40}$/.test(a.trim());
