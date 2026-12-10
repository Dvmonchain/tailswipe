import type { BuyStatus } from "@/lib/rwa/buyStatus";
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
  "newest",
] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export interface RowQuery {
  level?: "green" | "yellow" | "red";
  search?: string;
  issuer?: string;
  minLiquidity?: number;
  minVolume?: number;
  /** Only tokens with a Solana mint. */
  solanaOnly?: boolean;
  /**
   * Swipe feed gate. "buyable": only assets that passed the $1 buy check (plus ones still being
   * checked that have real liquidity). "viewOnly": every Solana asset, buyable ones first.
   */
  feed?: "buyable" | "viewOnly";
  /** Analyst filter: one buy status. */
  buyStatus?: BuyStatus;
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
    case "newest": {
      // When it arrived on Solana; unknown dates sort last.
      const t = r.solanaSince ? Date.parse(r.solanaSince) : NaN;
      return Number.isFinite(t) ? t : null;
    }
  }
}

/** In the default swipe feed: passed the buy check, or still being checked with real pool liquidity. */
export function isFeedBuyable(r: Pick<AssetRow, "buyStatus" | "solanaLiquidityUsd">) {
  return r.buyStatus === "buyable" || (r.buyStatus === "checking" && (r.solanaLiquidityUsd ?? 0) >= 10_000);
}

const FEED_RANK: Record<BuyStatus, number> = {
  buyable: 0,
  checking: 1,
  restricted: 2,
  no_liquidity: 3,
  not_on_solana: 4,
};

export function queryRows(all: readonly AssetRow[], q: RowQuery): RowQueryResult {
  let rows = all.slice();
  if (q.solanaOnly || q.feed) rows = rows.filter((r) => r.solanaMint);
  if (q.feed === "buyable") rows = rows.filter(isFeedBuyable);
  if (q.buyStatus) rows = rows.filter((r) => r.buyStatus === q.buyStatus);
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
        r.rwa?.fullName?.toLowerCase().includes(s) ||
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
  // View-only feed: buyable first, then still checking, then restricted / no market (stable).
  if (q.feed === "viewOnly") rows = [...rows].sort((a, b) => FEED_RANK[a.buyStatus] - FEED_RANK[b.buyStatus]);

  return { rows: rows.slice(q.offset, q.offset + q.limit), total: rows.length, hiddenRisky };
}

/** Thresholds offered by the Analyst liquidity and volume menus (USD). */
export const LIQ_STEPS = [10_000, 100_000, 1_000_000] as const;
export const VOL_STEPS = [10_000, 100_000, 1_000_000] as const;

type Facet = "level" | "issuer" | "buyStatus" | "minLiquidity" | "minVolume";

/** How many rows each menu option would give, keeping every other filter as it is. */
export interface FacetCounts {
  level: Record<"any" | "green" | "yellow" | "red", number>;
  issuer: Record<string, number> & { any: number };
  buyStatus: Record<BuyStatus | "any", number>;
  minLiquidity: Record<string, number>;
  minVolume: Record<string, number>;
}

/**
 * Facet counts for the Analyst menus. For each menu, rows are filtered by everything except that
 * menu, then counted per option, so "Liq ≥ $1M (21)" is exactly what picking it would list.
 */
export function facetCounts(all: readonly AssetRow[], q: RowQuery): FacetCounts {
  const without = (skip: Facet) =>
    queryRows(all, { ...q, [skip]: undefined, offset: 0, limit: Number.MAX_SAFE_INTEGER }).rows;

  const level = { any: 0, green: 0, yellow: 0, red: 0 };
  for (const r of without("level")) {
    level.any++;
    const l = r.score?.level;
    if (l) level[l]++;
  }
  const issuer: FacetCounts["issuer"] = { any: 0 };
  for (const r of without("issuer")) {
    issuer.any++;
    const id = r.rwa?.issuerId;
    if (id) issuer[id] = (issuer[id] ?? 0) + 1;
  }
  const buyStatus = { any: 0, buyable: 0, restricted: 0, no_liquidity: 0, not_on_solana: 0, checking: 0 };
  for (const r of without("buyStatus")) {
    buyStatus.any++;
    buyStatus[r.buyStatus]++;
  }
  const steps = (
    skip: "minLiquidity" | "minVolume",
    list: readonly number[],
    v: (r: AssetRow) => number | null,
  ) => {
    const rows = without(skip);
    const out: Record<string, number> = { "0": rows.length };
    for (const s of list) out[String(s)] = rows.filter((r) => (v(r) ?? 0) >= s).length;
    return out;
  };
  return {
    level,
    issuer,
    buyStatus,
    minLiquidity: steps("minLiquidity", LIQ_STEPS, (r) => r.solanaLiquidityUsd),
    minVolume: steps("minVolume", VOL_STEPS, (r) => r.volume24hUsd),
  };
}
