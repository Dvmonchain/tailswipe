import type { Confidence, Reason, SafetyLevel } from "@/lib/safety/score";

export type FeedMode = "trending" | "fresh" | "safer";
export const FEED_MODES: readonly FeedMode[] = ["trending", "fresh", "safer"] as const;

/**
 * Upstream source for a feed. "fresh" uses a filtered megafilter query by
 * default and the raw /new_pools firehose when the user opts into risky tokens.
 */
export type FeedSource = "trending" | "fresh" | "fresh_raw" | "safer";

export function feedSource(mode: FeedMode, showRisky: boolean): FeedSource {
  return mode === "fresh" && showRisky ? "fresh_raw" : mode;
}

/** One swipeable card. All prices are USD; the client converts to local currency. */
export interface FeedCard {
  mint: string;
  poolAddress: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  decimals: number | null;
  dex: string | null;
  quoteSymbol: string | null;

  priceUsd: number | null;
  change1hPct: number | null;
  change24hPct: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  marketCapUsd: number | null;
  fdvUsd: number | null;
  poolCreatedAt: string | null;
  ageHours: number | null;
  holders: number | null;
  top10Pct: number | null;
  buys24h: number | null;
  sells24h: number | null;
  gtVerified: boolean;

  safety: {
    version: string;
    score: number;
    level: SafetyLevel;
    confidence: Confidence;
    flags: string[];
    /** Top reasons, most important first (UI shows 3). */
    reasons: Reason[];
  };

  summary: string;
  summarySource: "ai" | "template";
}

export interface FeedResponse {
  mode: FeedMode;
  cards: FeedCard[];
  nextCursor: string | null;
  /** Red cards removed because showRisky=false. */
  hiddenRisky: number;
  generatedAt: string;
}
