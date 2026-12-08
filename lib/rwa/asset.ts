import "server-only";
import { CoinGeckoError, hasPaidPlan } from "@/lib/coingecko/client";
import { getCoinChart, getRwaChart, getRwaTickers } from "@/lib/coingecko/rwa";
import type { AssetRow } from "@/lib/assets/types";
import type { FeedCard } from "@/lib/feed/types";
import { rowToCard } from "./feed";
import { ensureUniverse, type UniverseAsset } from "./resolver";
import { toAssetRow } from "./rows";
import { getRoute, peekRoutes } from "./tradable";

/**
 * Data for the unified tokenized-asset page /asset/[id] (id = CoinGecko coin id of the token,
 * e.g. "tesla-xstock"). Everything comes from the cached universe except the chart and venues.
 */

export interface AssetDetail {
  row: AssetRow;
  /** Present when the token is on Solana (buyable through Jupiter). */
  card: FeedCard | null;
  /** Other tokenized versions of the same underlying (other issuers/chains), best first. */
  siblings: AssetRow[];
  plan: "pro" | "demo";
  builtAt: string;
}

export type AssetLookup =
  { status: "ok"; detail: AssetDetail } | { status: "loading" } | { status: "not_found" };

function findAsset(assets: UniverseAsset[], id: string) {
  // Non-Solana tokens are stored as "rwa:<rwaId>"; Solana ones by coin id.
  return assets.find((a) => a.id === id) ?? assets.find((a) => a.id === `rwa:${id}`);
}

export async function getAssetDetail(id: string): Promise<AssetLookup> {
  const u = await ensureUniverse();
  if (!u) return { status: "loading" };
  const a = findAsset(u.assets, id);
  if (!a) return u.partial ? { status: "loading" } : { status: "not_found" };

  // The page someone opened gets a fresh route check (top priority) when it isn't cached.
  const route = a.solanaMint ? await getRoute(a.solanaMint, 1e13) : { tradable: false as const, via: null };
  const row = toAssetRow(a, route);

  const sibs = u.assets.filter((x) => x.rwaId === a.rwaId && x.id !== a.id);
  const routes = await peekRoutes(sibs.flatMap((s) => (s.solanaMint ? [s.solanaMint] : [])));
  const siblings = sibs
    .map((s) =>
      toAssetRow(
        s,
        s.solanaMint
          ? (routes.get(s.solanaMint) ?? { tradable: "pending", via: null })
          : { tradable: false, via: null },
      ),
    )
    .sort(
      (x, y) =>
        (y.solanaLiquidityUsd ?? -1) - (x.solanaLiquidityUsd ?? -1) ||
        (y.volume24hUsd ?? 0) - (x.volume24hUsd ?? 0),
    )
    .slice(0, 12);

  return {
    status: "ok",
    detail: {
      row,
      card: rowToCard(row),
      siblings,
      plan: hasPaidPlan() ? "pro" : "demo",
      builtAt: u.builtAt,
    },
  };
}

export const ASSET_CHART_TFS = ["1d", "7d", "30d", "1y"] as const;
export type AssetChartTf = (typeof ASSET_CHART_TFS)[number];
const DAYS: Record<AssetChartTf, string> = { "1d": "1", "7d": "7", "30d": "30", "1y": "365" };

export interface AssetChart {
  tf: AssetChartTf;
  /** This token's price, [ms, usd]. */
  prices: [number, number][];
  /** CoinGecko's average across all tokenized versions (paid plans); null on Demo. */
  average: [number, number][] | null;
  averagePlanRequired: boolean;
  /** "average" when the token has no chart of its own (view-only RWAs): the line is the market average. */
  source: "token" | "average";
}

const clean = (s: [number, number | null][]) =>
  s.filter((p): p is [number, number] => p[1] !== null && p[1] > 0);

/** Thin long series so the response stays small (the chart is ~400px wide). */
function thin(s: [number, number][], max = 240) {
  if (s.length <= max) return s;
  const step = s.length / max;
  const out: [number, number][] = [];
  for (let i = 0; i < max; i++) out.push(s[Math.floor(i * step)]!);
  out.push(s[s.length - 1]!);
  return out;
}

export async function getAssetChart(id: string, rwaId: string, tf: AssetChartTf): Promise<AssetChart> {
  const days = DAYS[tf];
  const [token, avg] = await Promise.all([
    // View-only rows pass the RWA id, which has no coin chart: fall back to the market average.
    getCoinChart(id, days).catch((e) => (id === rwaId ? null : Promise.reject(e))),
    hasPaidPlan() ? getRwaChart(rwaId, days).catch(() => null) : Promise.resolve(null),
  ]);
  const average = avg ? thin(clean(avg.tokenized_prices)) : null;
  if (!token) {
    return { tf, prices: average ?? [], average: null, averagePlanRequired: !hasPaidPlan(), source: "average" };
  }
  return { tf, prices: thin(clean(token.prices)), average, averagePlanRequired: !hasPaidPlan(), source: "token" };
}

export interface Venue {
  market: string;
  pair: string;
  priceUsd: number | null;
  volumeUsd: number | null;
  spreadPct: number | null;
  url: string | null;
}

/** Where tokenized versions of this underlying trade (exchanges and DEXes). Paid plans only. */
export async function getAssetVenues(rwaId: string): Promise<Venue[]> {
  const t = await getRwaTickers(rwaId, 1);
  return t.tickers
    .filter((x) => !x.is_anomaly && !x.is_stale)
    .slice(0, 25)
    .map((x) => ({
      market: x.market?.name ?? x.market?.identifier ?? "Unknown",
      pair: [x.base, x.target].filter(Boolean).join("/"),
      priceUsd: x.converted_last?.usd ?? null,
      volumeUsd: x.converted_volume?.usd ?? null,
      spreadPct: x.bid_ask_spread_percentage ?? null,
      url: x.trade_url ?? null,
    }));
}

export function isPlanRequired(e: unknown) {
  return e instanceof CoinGeckoError && e.code === "PLAN_REQUIRED";
}
