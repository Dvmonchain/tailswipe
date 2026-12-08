import type { AssetClass, AssetRow, RwaInfo, Tradable } from "@/lib/assets/types";
import type { Confidence, Reason, SafetyLevel } from "@/lib/safety/score";

export type MemeFeedMode = "trending" | "fresh" | "safer";
export const FEED_MODES: readonly MemeFeedMode[] = ["trending", "fresh", "safer"] as const;

/** Feed modes for tokenized stocks, ETFs, commodities and pre-IPO tokens. */
export type RwaFeedMode = "movers" | "liquid" | "newest";
/** First = default tab: "Most liquid" puts well-known names (Tesla, Nvidia, S&P 500) first. */
export const RWA_FEED_MODES: readonly RwaFeedMode[] = ["liquid", "movers", "newest"] as const;

export type FeedMode = MemeFeedMode | RwaFeedMode;
export const FEED_MODE_LABEL: Record<FeedMode, string> = {
  trending: "Trending",
  fresh: "Fresh",
  safer: "Safer picks",
  movers: "Top movers",
  liquid: "Most liquid",
  newest: "Newest",
};

/** RWA facts on a card (tokenized stocks, ETFs, commodities, pre-IPO). */
export interface CardRwa extends RwaInfo {
  /** CoinGecko coin id of the token, e.g. "nvidia-xstock" (the /asset/[id] route). */
  assetId: string;
  tradable: Tradable;
  /** How Jupiter fills it: public pools, or JupiterZ market makers (RFQ). */
  via: "pool" | "rfq" | null;
  buyStatus: AssetRow["buyStatus"];
  buyReason: AssetRow["buyReason"];
  payWith: AssetRow["payWith"];
  uiMultiplier: number;
  transferFeeBps: number;
  issuerSiteUrl: string | null;
}

/**
 * Upstream source for a feed. "fresh" uses a filtered megafilter query by
 * default and the raw /new_pools firehose when the user opts into risky tokens.
 */
export type FeedSource = "trending" | "fresh" | "fresh_raw" | "safer";

export function feedSource(mode: MemeFeedMode, showRisky: boolean): FeedSource {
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

  /** Missing on meme cards (they are "meme"). */
  assetClass?: AssetClass;
  /** Present on RWA cards only. */
  rwa?: CardRwa;
  /** 7-day prices from CoinGecko (RWA cards draw this instead of a pool chart). */
  sparkline7d?: number[] | null;

  safety: {
    /** "quality" = Asset Quality Score (RWAs); missing or "safety" = meme Safety Score. */
    kind?: "safety" | "quality";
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
  /** RWA feeds: the tokenized-asset list is still being built on the server. */
  loading?: boolean;
  /** RWA class tabs: how many Solana assets in this tab can be bought now / are view-only. */
  buyableTotal?: number;
  viewOnlyTotal?: number;
}
