/**
 * Tailswipe Safety Score v1 — every threshold lives here.
 *
 * Curves are piecewise-linear over [input, score] points (score 0–100).
 * Liquidity, age and holder counts interpolate on log10(input) because the
 * difference between $10K and $100K matters far more than $1M vs $1.1M.
 */

export type CurvePoint = readonly [input: number, score: number];

export const SAFETY_CONFIG = {
  version: "v1",

  levels: {
    green: 70, // score >= green → green
    yellow: 45, // score >= yellow → yellow, else red
  },

  weights: {
    gtScore: 0.3,
    liquidity: 0.2,
    age: 0.15,
    holders: 0.15,
    txHealth: 0.1,
    volatility: 0.1,
  },

  hard: {
    minLiquidityUsd: 10_000,
    /** Zero sells in 24h while buys exceed this → honeypot pattern. */
    honeypotPatternMinBuys: 20,
  },

  /** Hard-flagged tokens are displayed with a score no higher than this. */
  hardFlagScoreCap: 30,

  /**
   * If more than this share of the total weight is unknown, confidence is
   * "low" and the token can't be green (it's capped at yellow).
   */
  lowConfidenceMissingWeight: 0.3,
  /** Score cap applied when confidence is low. */
  lowConfidenceScoreCap: 69,

  curves: {
    /** reserve_in_usd → score (log10 interpolation) */
    liquidityUsd: [
      [10_000, 15],
      [50_000, 45],
      [250_000, 75],
      [1_000_000, 92],
      [5_000_000, 100],
    ] as const satisfies readonly CurvePoint[],

    /** pool age in hours → score (log10 interpolation) */
    ageHours: [
      [1, 5],
      [6, 25],
      [24, 45],
      [24 * 7, 75],
      [24 * 30, 90],
      [24 * 180, 100],
    ] as const satisfies readonly CurvePoint[],

    /** holder count → score (log10 interpolation) */
    holderCount: [
      [50, 5],
      [500, 35],
      [2_000, 60],
      [10_000, 85],
      [50_000, 100],
    ] as const satisfies readonly CurvePoint[],

    /** % of supply held by top 10 wallets → score (linear) */
    top10Pct: [
      [15, 100],
      [30, 75],
      [50, 40],
      [70, 15],
      [90, 0],
    ] as const satisfies readonly CurvePoint[],

    /** min(buys,sells)/max(buys,sells) → score (linear) */
    buySellBalance: [
      [0, 0],
      [0.2, 35],
      [0.5, 75],
      [0.8, 100],
    ] as const satisfies readonly CurvePoint[],

    /** 24h transaction count → score (log10 interpolation) */
    txCount24h: [
      [10, 5],
      [100, 40],
      [1_000, 80],
      [5_000, 100],
    ] as const satisfies readonly CurvePoint[],

    /** |24h price change %| → score (linear). Combined with 1h: the worse one wins. */
    absChange24hPct: [
      [50, 100],
      [150, 70],
      [400, 40],
      [1_000, 15],
      [3_000, 0],
    ] as const satisfies readonly CurvePoint[],

    /** |1h price change %| → score (linear) */
    absChange1hPct: [
      [5, 100],
      [15, 85],
      [30, 60],
      [60, 35],
      [100, 15],
      [300, 0],
    ] as const satisfies readonly CurvePoint[],
  },

  /** Human-language bands used in reasons. */
  bands: {
    liquidity: { thin: 50_000, healthy: 250_000 },
    ageHours: { veryNew: 24, new: 24 * 7 },
    top10Pct: { concentrated: 50, spread: 25 },
    gtScore: { weak: 40, strong: 70 },
    absChange1hPct: { wild: 30 },
    absChange24hPct: { wild: 300 },
    buySellBalance: { lopsided: 0.25 },
    /** Trades needed in 24h before buy/sell balance means anything. */
    minTradesForBalance: 20,
    developerHoldingPct: { high: 10 },
  },
} as const;

export type SafetyConfig = typeof SAFETY_CONFIG;
