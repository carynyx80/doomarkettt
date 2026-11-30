import { BPS, CURVE_CONFIG, CURVE_SUPPLY, TOTAL_SUPPLY, WAD } from "./constants.js";

/** All money math is bigint fixed-point (18 decimals). No floats. */
export interface CurveState {
  virtualHype: bigint;
  virtualToken: bigint;
  /** Real HYPE held by the curve (raised). */
  realHype: bigint;
  /** Tokens still available to buy on the curve. */
  tokensRemaining: bigint;
}

export interface FeeConfig {
  tradeFeeBps: bigint;
  /** Portion of the trade (in bps of notional) that goes to the creator, carved out of tradeFeeBps. */
  creatorFeeBps: bigint;
}

export interface BuyQuote {
  hypeIn: bigint; // gross HYPE actually spent (may be < requested if curve caps)
  fee: bigint;
  creatorFee: bigint;
  platformFee: bigint;
  netHype: bigint; // HYPE added to curve reserves
  tokensOut: bigint;
  refund: bigint; // requested - hypeIn
  priceAfter: bigint;
  next: CurveState;
  completesCurve: boolean;
}

export interface SellQuote {
  tokensIn: bigint;
  grossHype: bigint;
  fee: bigint;
  creatorFee: bigint;
  platformFee: bigint;
  hypeOut: bigint;
  priceAfter: bigint;
  next: CurveState;
}

export const ceilDiv = (a: bigint, b: bigint): bigint => {
  if (b <= 0n) throw new Error("division by non-positive");
  if (a <= 0n) return a / b;
  return (a + b - 1n) / b;
};

export function initialCurve(): CurveState {
  return {
    virtualHype: CURVE_CONFIG.virtualHype0,
    virtualToken: CURVE_CONFIG.virtualToken0,
    realHype: 0n,
    tokensRemaining: CURVE_SUPPLY,
  };
}

/** Spot price in HYPE per whole token, scaled by 1e18. */
export function spotPrice(s: Pick<CurveState, "virtualHype" | "virtualToken">): bigint {
  return (s.virtualHype * WAD) / s.virtualToken;
}

/** Market cap in HYPE wei (price * total supply). */
export function marketCapHype(s: Pick<CurveState, "virtualHype" | "virtualToken">): bigint {
  return (spotPrice(s) * TOTAL_SUPPLY) / WAD;
}

/** Market cap in USD, scaled 1e18, given HYPE/USD scaled 1e18. */
export function marketCapUsd(s: Pick<CurveState, "virtualHype" | "virtualToken">, hypeUsd: bigint): bigint {
  return (marketCapHype(s) * hypeUsd) / WAD;
}

export function splitFee(notional: bigint, fees: FeeConfig) {
  if (fees.creatorFeeBps > fees.tradeFeeBps) throw new Error("creator fee exceeds trade fee");
  const fee = (notional * fees.tradeFeeBps) / BPS;
  const creatorFee = fees.tradeFeeBps === 0n ? 0n : (fee * fees.creatorFeeBps) / fees.tradeFeeBps;
  return { fee, creatorFee, platformFee: fee - creatorFee };
}

/** Quote a buy spending `hypeIn` gross HYPE. Rounds in favour of the curve. */
export function quoteBuy(s: CurveState, hypeIn: bigint, fees: FeeConfig): BuyQuote {
  if (hypeIn <= 0n) throw new Error("amount must be positive");
  if (s.tokensRemaining <= 0n) throw new Error("curve complete");
  const k = s.virtualHype * s.virtualToken;

  let gross = hypeIn;
  let { fee, creatorFee, platformFee } = splitFee(gross, fees);
  let net = gross - fee;
  let newVT = ceilDiv(k, s.virtualHype + net);
  let tokensOut = s.virtualToken - newVT;
  let completes = false;

  if (tokensOut >= s.tokensRemaining) {
    // Cap at the remaining curve supply and charge only what is needed.
    completes = true;
    tokensOut = s.tokensRemaining;
    newVT = s.virtualToken - tokensOut;
    net = ceilDiv(k, newVT) - s.virtualHype;
    gross = ceilDiv(net * BPS, BPS - fees.tradeFeeBps);
    ({ fee, creatorFee, platformFee } = splitFee(gross, fees));
    // keep accounting exact: net = gross - fee
    net = gross - fee;
    if (gross > hypeIn) {
      gross = hypeIn;
      ({ fee, creatorFee, platformFee } = splitFee(gross, fees));
      net = gross - fee;
    }
  }
  const newVH = s.virtualHype + net;
  const next: CurveState = {
    virtualHype: newVH,
    virtualToken: newVT,
    realHype: s.realHype + net,
    tokensRemaining: s.tokensRemaining - tokensOut,
  };
  return {
    hypeIn: gross,
    fee,
    creatorFee,
    platformFee,
    netHype: net,
    tokensOut,
    refund: hypeIn - gross,
    priceAfter: spotPrice(next),
    next,
    completesCurve: completes || next.tokensRemaining === 0n,
  };
}

/** Quote selling `tokensIn` tokens back to the curve. Rounds in favour of the curve. */
export function quoteSell(s: CurveState, tokensIn: bigint, fees: FeeConfig): SellQuote {
  if (tokensIn <= 0n) throw new Error("amount must be positive");
  const k = s.virtualHype * s.virtualToken;
  const newVT = s.virtualToken + tokensIn;
  const newVH = ceilDiv(k, newVT);
  let grossHype = s.virtualHype - newVH;
  if (grossHype > s.realHype) grossHype = s.realHype;
  const { fee, creatorFee, platformFee } = splitFee(grossHype, fees);
  const next: CurveState = {
    virtualHype: s.virtualHype - grossHype,
    virtualToken: newVT,
    realHype: s.realHype - grossHype,
    tokensRemaining: s.tokensRemaining + tokensIn,
  };
  return {
    tokensIn,
    grossHype,
    fee,
    creatorFee,
    platformFee,
    hypeOut: grossHype - fee,
    priceAfter: spotPrice(next),
    next,
  };
}

/** Progress toward graduation in bps (0..10000): max of curve sold % and mcap/target %. */
export function graduationProgressBps(s: CurveState, hypeUsd: bigint | null, targetUsd: bigint): bigint {
  const sold = CURVE_SUPPLY - s.tokensRemaining;
  const curveBps = (sold * BPS) / CURVE_SUPPLY;
  let mcapBps = 0n;
  if (hypeUsd && targetUsd > 0n) mcapBps = (marketCapUsd(s, hypeUsd) * BPS) / targetUsd;
  const p = curveBps > mcapBps ? curveBps : mcapBps;
  return p > BPS ? BPS : p;
}

export function shouldGraduate(s: CurveState, hypeUsd: bigint | null, targetUsd: bigint): boolean {
  if (s.tokensRemaining === 0n) return true;
  if (!hypeUsd || targetUsd <= 0n) return false;
  return marketCapUsd(s, hypeUsd) >= targetUsd;
}

/** Apply slippage tolerance (bps) to an expected output -> minimum acceptable output. */
export const minOut = (expected: bigint, slippageBps: bigint): bigint => (expected * (BPS - slippageBps)) / BPS;
