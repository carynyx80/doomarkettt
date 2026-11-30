import { describe, expect, it } from "vitest";
import { fmtHype, fmtPct, fmtPrice, fmtTokens, fmtUsd, shortAddr } from "./format";

const E18 = 10n ** 18n;

describe("format", () => {
  it("fmtHype", () => {
    expect(fmtHype(15n * E18 / 10n)).toBe("1.5");
    expect(fmtHype("0")).toBe("0");
    expect(fmtHype(1234n * E18)).toBe("1,234");
    expect(fmtHype(250_000n * E18)).toBe("250K");
  });
  it("fmtTokens", () => {
    expect(fmtTokens(800_000_000n * E18)).toBe("800M");
    expect(fmtTokens(1_234_567n * E18)).toBe("1.23M");
    expect(fmtTokens(12n * E18)).toBe("12");
  });
  it("fmtUsd", () => {
    expect(fmtUsd(null)).toBe("—");
    expect(fmtUsd((12_345n * E18).toString())).toBe("$12.3K");
  });
  it("fmtPrice", () => {
    expect(fmtPrice(1234n * 10n ** 7n)).toBe("0.0₇1234");
    expect(fmtPrice(5n * 10n ** 16n)).toBe("0.05");
    expect(fmtPrice(2n * E18)).toBe("2");
  });
  it("fmtPct + shortAddr", () => {
    expect(fmtPct(1234)).toBe("+12.34%");
    expect(fmtPct(-5)).toBe("-0.05%");
    expect(shortAddr("0xb6354ACBcEE2C1C671bB9606dbC56DEC9F8f9006")).toBe("0xb635…9006");
  });
});
