import type { AssetRow } from "./types";

/**
 * Filter, sort and page normalised rows (memes and tokenized assets alike). Pure: shared by the
 * swipe feed's RWA tabs and the Analyst screener, and unit-tested.
 */

export const SORT_KEYS = [
  "volume",
  "liquidity",
  "change1h",
  "change24h",
  "change7d",
  "movers",
  "marketCap",
  "holders",
  "score",
  "price",
  "name",
] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export interface RowQuery {
  level?: "green" | "yellow" | "red";
  search?: string;
  issuer?: string;
  minLiquidity?: number;
  minVolume?: number;
  /** Swipe feed: Solana-only, tradable (or pending with real liquidity). */
  solanaOnly?: boolean;
  /** Keep only these ids (e.g. newest listings). */
  ids?: ReadonlySet<string>;
  /** Red rows are hidden unless this is true (same guardrail as Swipe). */
  showRisky?: boolean;
  sort: SortKey;
  dir: "asc" | "desc";
  offset: number;
  limit: number;
}

export interface RowQueryResult {
  rows: AssetRow[];
  total: number;
  hiddenRisky: number;
}

/** Sort value; null = unknown, always sorted last whatever the direction. */
export function sortValue(r: AssetRow, k: SortKey): number | string | null {
  switch (k) {
    case "volume":
      return r.volume24hUsd;
    case "liquidity":
      return r.solanaLiquidityUsd;
    case "change1h":
      return r.change1hPct;
    case "change24h":
      return r.change24hPct;
    case "change7d":
      return r.change7dPct;
    case "movers":
      return r.change24hPct === null ? null : Math.abs(r.change24hPct);
    case "marketCap":
      return r.marketCapUsd ?? r.fdvUsd;
    case "holders":
      return r.holders;
    case "score":
      return r.score?.score ?? null;
    case "price":
      return r.priceUsd;
    case "name":
      return r.name.toLowerCase();
  }
}

export function queryRows(all: readonly AssetRow[], q: RowQuery): RowQueryResult {
  let rows = all.slice();
  if (q.solanaOnly) {
    rows = rows.filter(
      (r) =>
        r.solanaMint &&
        (r.tradable === true ||
          r.tradable === "market_closed" ||
          (r.tradable === "pending" && (r.solanaLiquidityUsd ?? 0) >= 10_000)),
    );
  }
  if (q.ids) rows = rows.filter((r) => q.ids!.has(r.id));
  let hiddenRisky = 0;
  if (!q.showRisky) {
    const before = rows.length;
    rows = rows.filter((r) => r.score?.level !== "red");
    hiddenRisky = before - rows.length;
  }
  if (q.level) rows = rows.filter((r) => r.score?.level === q.level);
  if (q.issuer) rows = rows.filter((r) => r.rwa?.issuerId === q.issuer);
  if (q.minLiquidity) rows = rows.filter((r) => (r.solanaLiquidityUsd ?? 0) >= q.minLiquidity!);
  if (q.minVolume) rows = rows.filter((r) => (r.volume24hUsd ?? 0) >= q.minVolume!);
  if (q.search) {
    const s = q.search.trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        r.name.toLowerCase().includes(s) ||
        r.symbol.toLowerCase().includes(s) ||
        r.rwa?.underlying.toLowerCase() === s ||
        r.rwa?.issuerName?.toLowerCase().includes(s) ||
        r.solanaMint === q.search!.trim(),
    );
  }

  const sign = q.dir === "asc" ? 1 : -1;
  rows.sort((a, b) => {
    const x = sortValue(a, q.sort);
    const y = sortValue(b, q.sort);
    if (x === null || y === null) {
      if (x !== y) return x === null ? 1 : -1;
    } else {
      const primary = (typeof x === "string" ? x.localeCompare(y as string) : x - (y as number)) * sign;
      if (primary) return primary;
    }
    // Ties (e.g. market-maker tokens with no pool) fall back to 24h volume, highest first.
    return (b.volume24hUsd ?? 0) - (a.volume24hUsd ?? 0);
  });

  return { rows: rows.slice(q.offset, q.offset + q.limit), total: rows.length, hiddenRisky };
}
