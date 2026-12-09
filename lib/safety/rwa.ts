/**
 * Asset Quality Score (RWA v1): for tokenized stocks, ETFs, commodities and pre-IPO tokens.
 *
 * Why a separate model: regulated issuers (xStocks, Ondo, …) keep mint and freeze authority for
 * compliance and corporate actions, so the meme Safety Score would wrongly flag them red. Here
 * those are informational. Pure function, no I/O; every threshold lives in RWA_CONFIG.
 *
 * Price tracking compares the Solana token's price with CoinGecko's RWA price. CoinGecko documents
 * that figure as the aggregated onchain tokenized market, not the underlying's spot price, so the
 * factor is labelled "vs. market average", never "vs. underlying".
 *
 * Money in reasons is written as {{usd:N}} tokens, so each reader sees their own currency.
 */
import type { CurvePoint } from "./config";
import { interpolate, type Reason, type SafetyLevel } from "./score";
import { formatUsdCompact as formatCompactUsd, usdToken } from "@/lib/format";

export const RWA_CONFIG = {
  version: "rwa-v2",
  levels: { green: 70, yellow: 45 },
  /**
   * Thin markets can't be green, however good the issuer and tracking (v2): known Solana liquidity
   * under $50K caps the score at 69 (yellow), and 24h volume under $10K adds an amber reason.
   * Unknown liquidity/volume (RFQ market makers) is not "thin" and is left alone.
   */
  thinMarket: { liquidityUnderUsd: 50_000, maxScore: 69, lowVolumeUnderUsd: 10_000 },
  weights: {
    issuer: 0.25,
    liquidity: 0.25,
    tracking: 0.2,
    volume: 0.15,
    venues: 0.1,
    holders: 0.05,
  },
  tracking: { warnPct: 2, redPct: 5 },
  hardFlagScoreCap: 30,
  curves: {
    /** Solana onchain reserve (USD) → score, log scale. */
    liquidityUsd: [
      [1_000, 5],
      [10_000, 30],
      [50_000, 55],
      [250_000, 80],
      [1_000_000, 95],
      [5_000_000, 100],
    ] as const satisfies readonly CurvePoint[],
    /** |premium/discount| % → score, linear. */
    trackingPct: [
      [0.25, 100],
      [1, 90],
      [2, 70],
      [5, 25],
    ] as const satisfies readonly CurvePoint[],
    /** Solana 24h volume (USD) → score, log scale. */
    volumeUsd: [
      [100, 5],
      [1_000, 25],
      [10_000, 55],
      [100_000, 85],
      [1_000_000, 100],
    ] as const satisfies readonly CurvePoint[],
    /** Number of trading venues (tickers) → score, log scale. */
    venues: [
      [1, 20],
      [3, 50],
      [10, 80],
      [30, 100],
    ] as const satisfies readonly CurvePoint[],
    /** Holder count → score, log scale. */
    holders: [
      [10, 10],
      [100, 40],
      [1_000, 75],
      [10_000, 100],
    ] as const satisfies readonly CurvePoint[],
  },
} as const;

export type RwaConfig = typeof RWA_CONFIG;
export type RwaFactorKey = keyof RwaConfig["weights"];

export interface RwaQualityInput {
  /** True if the issuer is in CoinGecko's /rwas/issuers/list. */
  issuerRecognized: boolean;
  issuerName?: string | null;
  /** Solana onchain liquidity (sum of pool reserves, USD). null = unknown. */
  solanaLiquidityUsd: number | null;
  /** Solana onchain price (USD). */
  solanaPriceUsd: number | null;
  /** CoinGecko RWA price: average across tokenized versions (USD). */
  referencePriceUsd: number | null;
  /**
   * Price units per token relative to the reference (e.g. a token that represents 1/10 share).
   * Defaults to 1. Set only when CoinGecko data shows a fixed ratio.
   */
  referenceRatio?: number;
  solanaVolume24hUsd: number | null;
  /** /rwas/{id}/tickers total. null = unknown (call failed). */
  venueCount: number | null;
  holderCount: number | null;
  mintAuthority?: boolean | null;
  freezeAuthority?: boolean | null;
}

export interface RwaFactorResult {
  key: RwaFactorKey;
  label: string;
  weight: number;
  score: number | null;
  value: string;
}

export interface RwaQualityResult {
  kind: "quality";
  version: string;
  score: number;
  level: SafetyLevel;
  flags: string[];
  reasons: string[];
  reasonDetails: Reason[];
  factors: RwaFactorResult[];
  /** Signed premium (+) / discount (−) vs. market average, in %; null if unknown. */
  trackingPct: number | null;
}

const pct = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(n !== 0 && Math.abs(n) < 1 ? 2 : 1)}%`;

/** Signed % difference of the Solana price from the reference, or null. */
export function trackingDeviationPct(
  input: Pick<RwaQualityInput, "solanaPriceUsd" | "referencePriceUsd" | "referenceRatio">,
) {
  const { solanaPriceUsd: p, referencePriceUsd: ref } = input;
  if (!p || !ref || p <= 0 || ref <= 0) return null;
  const expected = ref * (input.referenceRatio ?? 1);
  // Rounded so exact boundaries (e.g. 2.000%) aren't pushed over by floating-point noise.
  return Math.round((p / expected - 1) * 100 * 10_000) / 10_000;
}

export function computeRwaQuality(input: RwaQualityInput, cfg: RwaConfig = RWA_CONFIG): RwaQualityResult {
  const w = cfg.weights;
  const flags: string[] = [];
  const reasons: Reason[] = [];
  const track = trackingDeviationPct(input);
  const absTrack = track === null ? null : Math.abs(track);
  const liq = input.solanaLiquidityUsd;

  const factors: RwaFactorResult[] = [
    {
      key: "issuer",
      label: "Issuer recognised by CoinGecko",
      weight: w.issuer,
      score: input.issuerRecognized ? 100 : 0,
      value: input.issuerRecognized ? (input.issuerName ?? "yes") : "unknown issuer",
    },
    {
      key: "liquidity",
      label: "Solana liquidity",
      weight: w.liquidity,
      score: liq === null ? null : liq <= 0 ? 0 : interpolate(liq, cfg.curves.liquidityUsd, true),
      value: liq === null ? "unknown" : formatCompactUsd(liq),
    },
    {
      key: "tracking",
      label: "Price vs. market average",
      weight: w.tracking,
      score:
        absTrack === null
          ? null
          : absTrack > cfg.tracking.redPct
            ? 0
            : interpolate(absTrack, cfg.curves.trackingPct),
      value: track === null ? "unknown" : pct(track),
    },
    {
      key: "volume",
      label: "24h volume on Solana",
      weight: w.volume,
      score:
        input.solanaVolume24hUsd === null
          ? null
          : input.solanaVolume24hUsd <= 0
            ? 0
            : interpolate(input.solanaVolume24hUsd, cfg.curves.volumeUsd, true),
      value: input.solanaVolume24hUsd === null ? "unknown" : formatCompactUsd(input.solanaVolume24hUsd),
    },
    {
      key: "venues",
      label: "Trading venues",
      weight: w.venues,
      score:
        input.venueCount === null
          ? null
          : input.venueCount <= 0
            ? 0
            : interpolate(input.venueCount, cfg.curves.venues, true),
      value: input.venueCount === null ? "unknown" : String(input.venueCount),
    },
    {
      key: "holders",
      label: "Holders",
      weight: w.holders,
      score:
        input.holderCount === null
          ? null
          : input.holderCount <= 0
            ? 0
            : interpolate(input.holderCount, cfg.curves.holders, true),
      value: input.holderCount === null ? "unknown" : input.holderCount.toLocaleString("en-US"),
    },
  ];

  // Weighted mean over known factors: unknown weight is shared out proportionally.
  const known = factors.filter((f) => f.score !== null);
  const knownWeight = known.reduce((a, f) => a + f.weight, 0);
  let score = knownWeight > 0 ? known.reduce((a, f) => a + f.weight * f.score!, 0) / knownWeight : 0;

  // Hard red flags.
  if (!input.issuerRecognized) {
    flags.push("UNKNOWN_ISSUER");
    reasons.push({
      text: "Issuer isn't on CoinGecko's list of recognised RWA issuers",
      tone: "bad",
      priority: 100,
    });
  }
  if (liq !== null && liq <= 0) {
    flags.push("NO_SOLANA_LIQUIDITY");
    reasons.push({ text: "No liquidity on Solana: you may not be able to sell", tone: "bad", priority: 99 });
  }
  if (absTrack !== null && absTrack > cfg.tracking.redPct) {
    flags.push("TRACKING_DEVIATION");
    reasons.push({
      text: `Price is ${pct(track!)} off the market average across tokenized versions`,
      tone: "bad",
      priority: 98,
    });
  }
  const hard = flags.length > 0;
  if (hard) score = Math.min(score, cfg.hardFlagScoreCap);
  const thin = liq !== null && liq > 0 && liq < cfg.thinMarket.liquidityUnderUsd;
  if (thin) score = Math.min(score, cfg.thinMarket.maxScore);
  score = Math.round(score);
  const level: SafetyLevel = hard
    ? "red"
    : score >= cfg.levels.green
      ? "green"
      : score >= cfg.levels.yellow
        ? "yellow"
        : "red";

  // Softer reasons.
  if (input.issuerRecognized && input.issuerName)
    reasons.push({
      text: `Issued by ${input.issuerName}, a recognised RWA issuer`,
      tone: "good",
      priority: 60,
    });
  if (absTrack !== null && absTrack <= cfg.tracking.redPct) {
    if (absTrack > cfg.tracking.warnPct)
      reasons.push({ text: `Price is ${pct(track!)} off the market average`, tone: "warn", priority: 80 });
    else
      reasons.push({
        text: `Tracks the market average closely (${pct(track!)})`,
        tone: "good",
        priority: 55,
      });
  } else if (track === null) {
    reasons.push({ text: "No reference price to check tracking", tone: "info", priority: 20 });
  }
  if (liq !== null && liq > 0) {
    const s = interpolate(liq, cfg.curves.liquidityUsd, true);
    if (s < 30)
      reasons.push({
        text: `Thin Solana liquidity (${usdToken(liq)}): big buys move the price`,
        tone: "warn",
        priority: 85,
      });
    else if (thin)
      reasons.push({
        text: `Solana liquidity under ${usdToken(cfg.thinMarket.liquidityUnderUsd)} (${usdToken(liq)}): capped at yellow`,
        tone: "warn",
        priority: 84,
      });
    else if (s >= 80)
      reasons.push({ text: `Deep Solana liquidity (${usdToken(liq)})`, tone: "good", priority: 50 });
  }
  if (input.solanaVolume24hUsd !== null && input.solanaVolume24hUsd < cfg.thinMarket.lowVolumeUnderUsd)
    reasons.push({
      text: `Low trading activity: ${usdToken(Math.max(0, input.solanaVolume24hUsd))} traded on Solana in 24h`,
      tone: "warn",
      priority: 70,
    });
  if (input.mintAuthority || input.freezeAuthority)
    reasons.push({
      text: "Issuer-controlled mint/freeze: normal for regulated tokenized stocks",
      tone: "info",
      priority: 10,
    });

  reasons.sort((a, b) => b.priority - a.priority);
  return {
    kind: "quality",
    version: cfg.version,
    score,
    level,
    flags,
    reasons: reasons.map((r) => r.text),
    reasonDetails: reasons,
    factors,
    trackingPct: track,
  };
}
