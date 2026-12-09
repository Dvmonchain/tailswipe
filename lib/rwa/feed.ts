import "server-only";
import { z } from "zod";
import { cgGet } from "@/lib/coingecko/client";
import { ENDPOINTS } from "@/lib/coingecko/registry";
import type { AssetRow, AssetTab } from "@/lib/assets/types";
import type { FeedCard, FeedResponse, RwaFeedMode } from "@/lib/feed/types";
import { rwaTemplateSummary } from "@/lib/summary/rwaTemplate";
import type { SortKey } from "@/lib/assets/query";
import { getRwaRows } from "./serve";

/**
 * The swipe feed for tokenized stocks, ETFs, commodities and pre-IPO tokens.
 * Only Solana tokens Jupiter can route (or that are queued with real liquidity) appear; red ones
 * are hidden unless the user turns on "Show risky tokens".
 *
 * Modes: Top movers (largest 24h move either way), Most liquid (deepest Solana pools, then
 * market-maker tokens by volume), Newest (CoinGecko's recently listed coins).
 */

export const RWA_PAGE_SIZE = 20;

const NewCoinsSchema = z.array(z.object({ id: z.string(), activated_at: z.number().nullable().optional() }));

async function newestIds(): Promise<Map<string, number>> {
  const list = await cgGet("/coins/list/new", NewCoinsSchema, ENDPOINTS.coins_list_new.ttlSeconds);
  return new Map(list.map((c) => [c.id, c.activated_at ?? 0]));
}

const SORT: Record<RwaFeedMode, SortKey> = { movers: "movers", liquid: "liquidity", newest: "volume" };

export function rowToCard(r: AssetRow): FeedCard | null {
  if (!r.solanaMint || !r.rwa || !r.score) return null;
  const cls = r.assetClass === "meme" ? "other" : r.assetClass;
  return {
    mint: r.solanaMint,
    poolAddress: "",
    name: r.name,
    symbol: r.symbol,
    imageUrl: r.imageUrl,
    decimals: r.decimals,
    dex: r.rwa.issuerName,
    quoteSymbol: null,
    priceUsd: r.priceUsd,
    change1hPct: r.change1hPct,
    change24hPct: r.change24hPct,
    liquidityUsd: r.solanaLiquidityUsd,
    volume24hUsd: r.volume24hUsd,
    marketCapUsd: r.marketCapUsd,
    fdvUsd: r.fdvUsd,
    poolCreatedAt: null,
    ageHours: null,
    holders: r.holders,
    top10Pct: null,
    buys24h: null,
    sells24h: null,
    gtVerified: false,
    assetClass: r.assetClass,
    rwa: {
      ...r.rwa,
      assetId: r.id,
      tradable: r.tradable,
      via: r.via,
      buyStatus: r.buyStatus,
      buyReason: r.buyReason,
      payWith: r.payWith,
      uiMultiplier: r.uiMultiplier,
      transferFeeBps: r.transferFeeBps,
      issuerSiteUrl: r.issuerSiteUrl,
    },
    sparkline7d: r.sparkline7d,
    safety: {
      kind: "quality",
      version: r.score.version,
      score: r.score.score,
      level: r.score.level,
      confidence: "high",
      flags: r.score.flags,
      reasons: r.score.reasons,
    },
    summary: rwaTemplateSummary({
      symbol: r.symbol,
      underlying: r.rwa.underlying,
      underlyingName: r.rwa.underlyingName,
      assetClass: cls,
      issuerName: r.rwa.issuerName,
      issuerRecognized: r.rwa.issuerRecognized,
      priceUsd: r.priceUsd,
      trackingPct: r.rwa.trackingPct,
      solanaLiquidityUsd: r.solanaLiquidityUsd,
      via: r.via,
      tradable: r.tradable,
      level: r.score.level,
    }),
    summarySource: "template",
  };
}

export interface RwaFeedRequest {
  tab: Exclude<AssetTab, "meme">;
  mode: RwaFeedMode;
  cursor: number;
  showRisky: boolean;
  /** Also show Solana assets that can't be bought right now (restricted / no market), after the buyable ones. */
  viewOnly?: boolean;
}

export async function getRwaFeed(req: RwaFeedRequest): Promise<FeedResponse> {
  let ids: ReadonlySet<string> | undefined;
  let activated: Map<string, number> | null = null;
  if (req.mode === "newest") {
    const m = await newestIds();
    activated = m;
    ids = new Set(m.keys());
  }

  const offset = (req.cursor - 1) * RWA_PAGE_SIZE;
  const res = await getRwaRows({
    tab: req.tab,
    feed: req.viewOnly ? "viewOnly" : "buyable",
    showRisky: req.showRisky,
    ids,
    sort: SORT[req.mode],
    dir: "desc",
    offset: activated ? 0 : offset,
    limit: activated ? 200 : RWA_PAGE_SIZE,
  });
  let rows = res.rows;
  if (activated) {
    rows = [...rows]
      .sort((a, b) => (activated.get(b.id) ?? 0) - (activated.get(a.id) ?? 0))
      .slice(offset, offset + RWA_PAGE_SIZE);
  }
  const cards = rows.map(rowToCard).filter((c): c is FeedCard => c !== null);
  // Counts for the "Show view-only assets" toggle and the empty-tab explainer (first page only).
  const counts =
    req.cursor === 1
      ? await getRwaRows({
          tab: req.tab,
          feed: "viewOnly",
          showRisky: true,
          sort: "volume",
          dir: "desc",
          offset: 0,
          limit: 100_000,
        })
      : null;
  const buyableTotal = counts?.rows.filter((r) => r.buyStatus === "buyable").length;
  const viewOnlyTotal = counts?.rows.filter(
    (r) => r.buyStatus === "restricted" || r.buyStatus === "no_liquidity",
  ).length;
  const more = offset + RWA_PAGE_SIZE < res.total;
  return {
    mode: req.mode,
    cards,
    nextCursor: more ? String(req.cursor + 1) : null,
    hiddenRisky: req.cursor === 1 ? res.hiddenRisky : 0,
    generatedAt: new Date().toISOString(),
    loading: res.loading,
    buyableTotal,
    viewOnlyTotal,
  };
}
