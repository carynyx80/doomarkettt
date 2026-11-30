/** Parse a decimal string ("1.5") into bigint fixed-point with `decimals` places. No floats. */
export function parseUnits(value: string, decimals = 18): bigint {
  const v = value.trim();
  if (!/^\d+(\.\d+)?$/.test(v)) throw new Error(`invalid amount: ${value}`);
  const [whole, frac = ""] = v.split(".");
  if (frac.length > decimals) throw new Error(`too many decimals (max ${decimals})`);
  return BigInt(whole + frac.padEnd(decimals, "0"));
}

export function formatUnits(value: bigint, decimals = 18, maxFrac = 6): string {
  const neg = value < 0n;
  const v = neg ? -value : value;
  const base = 10n ** BigInt(decimals);
  const whole = v / base;
  let frac = (v % base).toString().padStart(decimals, "0").slice(0, maxFrac).replace(/0+$/, "");
  return `${neg ? "-" : ""}${whole.toString()}${frac ? "." + frac : ""}`;
}

/** Anonymous creator handle, e.g. "Shade #0193". */
export const shadeHandle = (n: number) => `Shade #${n.toString().padStart(4, "0")}`;
