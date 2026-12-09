import type { AssetTab } from "@/lib/assets/types";

/** One CoinGecko category (from /coins/categories), trimmed for the heatmap. */
export interface HeatCell {
  id: string;
  name: string;
  marketCapUsd: number;
  change24hPct: number | null;
  volume24hUsd: number | null;
  topCoins: string[];
  /** Screener tab this category opens, when Tailswipe lists its assets. */
  tab: AssetTab | null;
  /**
   * "category": CoinGecko's category figure. "coins": recomputed from the category's coins, because
   * the category figure jumps when coins join or leave (seen live: +131% while its coins moved +0.5%).
   */
  changeSource: "category" | "coins";
}

/** Above this, a category's own 24h change is treated as a membership jump and recomputed. */
export const SUSPECT_CHANGE_PCT = 25;

/** Market-cap-weighted 24h change of a set of coins (from /coins/markets). */
export function weightedChange(
  coins: readonly { market_cap?: number | null; market_cap_change_24h?: number | null }[],
) {
  let now = 0;
  let delta = 0;
  for (const c of coins) {
    if (!c.market_cap || c.market_cap <= 0) continue;
    now += c.market_cap;
    delta += c.market_cap_change_24h ?? 0;
  }
  const before = now - delta;
  return before > 0 ? (delta / before) * 100 : null;
}

export const HEAT_GROUPS = ["tokenized", "memes", "sectors"] as const;
export type HeatGroup = (typeof HEAT_GROUPS)[number];
export const HEAT_GROUP_LABEL: Record<HeatGroup, string> = {
  tokenized: "Tokenized assets",
  memes: "Memecoins",
  sectors: "Top sectors",
};

const TAB_OF: Record<string, AssetTab> = {
  "tokenized-stock": "stock",
  "tokenized-gold": "commodity",
  "tokenized-silver": "commodity",
  "tokenized-commodities": "commodity",
  "tokenized-exchange-traded-funds-etfs": "etf",
  "tokenized-exchange-traded-product-etps": "etf",
  "tokenized-pre-ipo-stocks": "pre_ipo",
  "solana-meme-coins": "meme",
};

export interface RawCategory {
  id: string;
  name: string;
  market_cap?: number | null;
  market_cap_change_24h?: number | null;
  volume_24h?: number | null;
  top_3_coins_id?: string[] | null;
}

const inGroup: Record<HeatGroup, (id: string) => boolean> = {
  tokenized: (id) => /tokeniz|real-world-assets/.test(id),
  memes: (id) => /meme|pump-fun$|letsbonk-fun/.test(id),
  sectors: () => true,
};

const LIMIT: Record<HeatGroup, number> = { tokenized: 24, memes: 18, sectors: 30 };

/** Categories for one heatmap group: those with a market cap, largest first. */
export function groupCategories(list: readonly RawCategory[], group: HeatGroup): HeatCell[] {
  return list
    .filter((c) => (c.market_cap ?? 0) > 0 && inGroup[group](c.id))
    .sort((a, b) => (b.market_cap ?? 0) - (a.market_cap ?? 0))
    .slice(0, LIMIT[group])
    .map((c) => ({
      id: c.id,
      name: c.name,
      marketCapUsd: c.market_cap!,
      change24hPct: typeof c.market_cap_change_24h === "number" ? c.market_cap_change_24h : null,
      volume24hUsd: c.volume_24h ?? null,
      topCoins: (c.top_3_coins_id ?? []).slice(0, 3),
      tab: TAB_OF[c.id] ?? null,
      changeSource: "category" as const,
    }));
}

/**
 * Diverging colour step for a 24h change: -3 (falling hard) … 0 (flat) … +3 (rising hard).
 * Breaks at 0.5%, 2% and 5%: category moves are small, so the scale is tighter than for tokens.
 */
export function heatStep(pct: number | null): number {
  if (pct === null || !Number.isFinite(pct)) return 0;
  const a = Math.abs(pct);
  const s = a < 0.5 ? 0 : a < 2 ? 1 : a < 5 ? 2 : 3;
  return pct < 0 && s > 0 ? -s : s;
}
