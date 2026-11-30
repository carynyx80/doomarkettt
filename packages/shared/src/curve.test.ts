import { describe, expect, it } from "vitest";
import { CURVE_SUPPLY, WAD } from "./constants.js";
import { initialCurve, quoteBuy, quoteSell, spotPrice, shouldGraduate, splitFee, graduationProgressBps, minOut } from "./curve.js";
import { parseUnits, formatUnits } from "./format.js";

const fees = { tradeFeeBps: 100n, creatorFeeBps: 30n };

describe("curve math", () => {
  it("buy increases price and conserves k (rounded up)", () => {
    const s = initialCurve();
    const q = quoteBuy(s, 1n * WAD, fees);
    expect(q.fee).toBe(WAD / 100n);
    expect(q.netHype + q.fee).toBe(q.hypeIn);
    expect(q.next.virtualHype * q.next.virtualToken >= s.virtualHype * s.virtualToken).toBe(true);
    expect(spotPrice(q.next) > spotPrice(s)).toBe(true);
    expect(q.tokensOut > 0n).toBe(true);
  });

  it("buy then sell round-trip never profits the trader", () => {
    const s = initialCurve();
    const b = quoteBuy(s, 5n * WAD, fees);
    const sl = quoteSell(b.next, b.tokensOut, fees);
    expect(sl.hypeOut < 5n * WAD).toBe(true);
    expect(sl.next.realHype >= 0n).toBe(true);
  });

  it("caps at remaining curve supply and refunds the excess", () => {
    const s = initialCurve();
    const q = quoteBuy(s, 10_000n * WAD, fees);
    expect(q.tokensOut).toBe(CURVE_SUPPLY);
    expect(q.completesCurve).toBe(true);
    expect(q.refund > 0n).toBe(true);
    expect(q.hypeIn + q.refund).toBe(10_000n * WAD);
    expect(q.next.tokensRemaining).toBe(0n);
    // ~293 HYPE net raised for the full curve
    expect(q.next.realHype / WAD).toBeGreaterThanOrEqual(292n);
    expect(q.next.realHype / WAD).toBeLessThanOrEqual(294n);
  });

  it("splits fees between creator and platform exactly", () => {
    const f = splitFee(12345678901234567n, fees);
    expect(f.creatorFee + f.platformFee).toBe(f.fee);
    expect(() => splitFee(1n, { tradeFeeBps: 10n, creatorFeeBps: 20n })).toThrow();
  });

  it("graduation trigger: sold out or mcap target", () => {
    const s = initialCurve();
    expect(shouldGraduate(s, null, 69_000n * WAD)).toBe(false);
    expect(shouldGraduate(s, 1_000_000n * WAD, 69_000n * WAD)).toBe(true);
    const full = quoteBuy(s, 1000n * WAD, fees).next;
    expect(shouldGraduate(full, null, 69_000n * WAD)).toBe(true);
    expect(graduationProgressBps(full, null, 69_000n * WAD)).toBe(10_000n);
  });

  it("minOut applies slippage", () => {
    expect(minOut(10_000n, 100n)).toBe(9_900n);
  });
});

describe("units", () => {
  it("parses and formats without floats", () => {
    expect(parseUnits("1.5")).toBe(1_500_000_000_000_000_000n);
    expect(parseUnits("0.000000000000000001")).toBe(1n);
    expect(formatUnits(1_500_000_000_000_000_000n)).toBe("1.5");
    expect(() => parseUnits("1e5")).toThrow();
    expect(() => parseUnits("-1")).toThrow();
  });
});
