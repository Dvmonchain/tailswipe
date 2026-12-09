/** A token bought through Tailswipe, stored in the browser per wallet. */
export interface Snipe {
  signature: string;
  wallet: string;
  mint: string;
  poolAddress: string | null;
  symbol: string;
  name: string;
  imageUrl: string | null;
  decimals: number | null;
  /** What the user paid, in USD at the time (Jupiter's inUsdValue, else the chosen amount). */
  costUsd: number;
  payToken: "SOL" | "USDC";
  /** Raw output amount received (base units). */
  outAmount: string;
  priceUsdAtBuy: number | null;
  safetyLevel: "green" | "yellow" | "red";
  boughtAt: string;
}

export interface PricesResponse {
  prices: Record<
    string,
    {
      priceUsd: number | null;
      decimals: number | null;
      name: string | null;
      symbol: string | null;
      imageUrl: string | null;
    }
  >;
  updatedAt: string;
}

/** Current value and PnL of a snipe, or nulls when price/decimals are unknown. */
export function valueSnipe(s: Snipe, priceUsd: number | null | undefined, decimals?: number | null) {
  const d = s.decimals ?? decimals ?? null;
  if (priceUsd == null || d == null) return { tokens: null, valueUsd: null, pnlUsd: null, pnlPct: null };
  const tokens = Number(s.outAmount) / 10 ** d;
  const valueUsd = tokens * priceUsd;
  const pnlUsd = valueUsd - s.costUsd;
  return { tokens, valueUsd, pnlUsd, pnlPct: s.costUsd > 0 ? (pnlUsd / s.costUsd) * 100 : null };
}
