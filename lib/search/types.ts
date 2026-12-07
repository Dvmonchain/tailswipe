/** One search hit (no safety score: that needs token info; the token page computes it). */
export interface SearchResult {
  mint: string;
  poolAddress: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  dex: string | null;
  priceUsd: number | null;
  change24hPct: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
}

export interface SearchResponse {
  query: string;
  /** Set when the query is itself a token address: go straight to it. */
  directMint: string | null;
  results: SearchResult[];
}
