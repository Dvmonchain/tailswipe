import type { SafetyLevel } from "@/lib/safety/score";

/** Result groups, in chip order: Memes & Long Tail · Stocks · ETFs · Commodities · Pre-IPO. */
export const SEARCH_CLASSES = ["meme", "stock", "etf", "commodity", "pre_ipo"] as const;
export type SearchClass = (typeof SEARCH_CLASSES)[number];

export const SEARCH_CLASS_LABEL: Record<SearchClass, string> = {
  meme: "Memes & Long Tail",
  stock: "Stocks",
  etf: "ETFs",
  commodity: "Commodities",
  pre_ipo: "Pre-IPO",
};

/** One search hit: a meme / long-tail token (Safety Score) or a tokenized asset (Quality Score). */
export interface SearchItem {
  mint: string;
  /** /asset/[id] for tokenized assets, /token/[mint]?pool= for memes. */
  href: string;
  assetClass: SearchClass;
  symbol: string;
  /** Display name (issuer suffix dropped when the issuer badge shows it). */
  name: string;
  /** Full CoinGecko name, for the tooltip. */
  fullName: string | null;
  issuerName: string | null;
  imageUrl: string | null;
  priceUsd: number | null;
  change24hPct: number | null;
  /** Liquidity on Solana (memes: the pool's; tokenized assets: all pools). */
  liquidityUsd: number | null;
  score: { kind: "safety" | "quality"; score: number; level: SafetyLevel } | null;
  /** Ranking only: higher = closer match. */
  match: number;
}

export interface SearchGroup {
  assetClass: SearchClass;
  label: string;
  items: SearchItem[];
}

export interface SearchResponse {
  query: string;
  /** Set when the query is a Solana address: where it opens (asset page for tokenized assets). */
  directHref: string | null;
  /** A pasted address that can't be a Solana token. */
  addressError: "evm" | "invalid" | null;
  /** Non-empty groups, best match first. */
  groups: SearchGroup[];
  /** The tokenized-asset index is still loading (results may be incomplete). */
  indexLoading: boolean;
}
