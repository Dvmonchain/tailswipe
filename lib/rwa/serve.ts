import "server-only";
import type { AssetRow, AssetTab } from "@/lib/assets/types";
import { ensureUniverse, type Universe } from "./resolver";
import { toAssetRow } from "./rows";
import { enqueueTradable, peekRoutes } from "./tradable";

export const SORT_KEYS = ["volume", "liquidity", "change24h", "movers", "marketCap", "score", "name"] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export interface RwaQuery {
  tab: AssetTab;
  level?: "green" | "yellow" | "red";
  search?: string;
  issuer?: string;
  minLiquidity?: number;
  minVolume?: number;
  /** Swipe feed: Solana-only, tradable (or pending with real liquidity), red hidden unless asked. */
  solanaOnly?: boolean;
  /** Keep only these ids (e.g. newest listings). */
  ids?: ReadonlySet<string>;
  showRisky?: boolean;
  sort: SortKey;
  dir: "asc" | "desc";
  offset: number;
  limit: number;
}

export interface RwaRowsResult {
  rows: AssetRow[];
  total: number;
  /** True while the resolver is still filling in the long tail ("Loading tokenized stocks…"). */
  loading: boolean;
  stage: Universe["stage"] | "starting";
  counts: Universe["counts"] | null;
  hiddenRisky: number;
}

const sortValue = (r: AssetRow, k: SortKey): number | string => {
  switch (k) {
    case "volume":
      return r.volume24hUsd ?? -1;
    case "liquidity":
      return r.solanaLiquidityUsd ?? -1;
    case "change24h":
      return r.change24hPct ?? -Infinity;
    case "movers":
      return Math.abs(r.change24hPct ?? 0);
    case "marketCap":
      return r.marketCapUsd ?? -1;
    case "score":
      return r.score?.score ?? -1;
    case "name":
      return r.name.toLowerCase();
  }
};

export async function getRwaRows(q: RwaQuery): Promise<RwaRowsResult> {
  const u = await ensureUniverse();
  if (!u) return { rows: [], total: 0, loading: true, stage: "starting", counts: null, hiddenRisky: 0 };

  const routes = await peekRoutes(u.assets.filter((a) => a.solanaMint).map((a) => a.solanaMint!));
  let rows = u.assets
    .filter((a) => q.tab === "all" || a.assetClass === q.tab)
    .map((a) =>
      toAssetRow(
        a,
        a.solanaMint ? (routes.get(a.solanaMint) ?? { tradable: "pending", via: null }) : { tradable: false, via: null },
      ),
    );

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
  if (q.solanaOnly && !q.showRisky) {
    const before = rows.length;
    rows = rows.filter((r) => r.score?.level !== "red");
    hiddenRisky = before - rows.length;
  }
  if (q.level) rows = rows.filter((r) => r.score?.level === q.level);
  if (q.issuer) rows = rows.filter((r) => r.rwa?.issuerId === q.issuer);
  if (q.minLiquidity) rows = rows.filter((r) => (r.solanaLiquidityUsd ?? 0) >= q.minLiquidity!);
  if (q.minVolume) rows = rows.filter((r) => (r.volume24hUsd ?? 0) >= q.minVolume!);
  if (q.search) {
    const s = q.search.toLowerCase();
    rows = rows.filter(
      (r) =>
        r.name.toLowerCase().includes(s) ||
        r.symbol.toLowerCase().includes(s) ||
        r.rwa?.underlying.toLowerCase() === s ||
        r.solanaMint === q.search,
    );
  }

  const sign = q.dir === "asc" ? 1 : -1;
  rows.sort((a, b) => {
    const x = sortValue(a, q.sort);
    const y = sortValue(b, q.sort);
    const primary = (typeof x === "string" ? x.localeCompare(y as string) : x - (y as number)) * sign;
    // Ties (e.g. market-maker tokens with no pool) fall back to 24h volume, highest first.
    return primary || (b.volume24hUsd ?? 0) - (a.volume24hUsd ?? 0);
  });

  const page = rows.slice(q.offset, q.offset + q.limit);
  // Rows people are looking at get their Jupiter route checked first.
  enqueueTradable(
    page.filter((r) => r.solanaMint && r.tradable === "pending").map((r) => ({ mint: r.solanaMint!, priority: 1e12 })),
  );
  return { rows: page, total: rows.length, loading: u.partial, stage: u.stage, counts: u.counts, hiddenRisky };
}
