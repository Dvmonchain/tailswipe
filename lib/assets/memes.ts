import "server-only";
import { peekPage, warmPagesInOrder, type Scheduler } from "@/lib/feed/pipeline";
import { getFeedResponse } from "@/lib/feed/serve";
import { feedSource, type FeedCard, type MemeFeedMode } from "@/lib/feed/types";
import { enqueueTradable, peekRoutes, PENDING_ROUTE, type RouteInfo } from "@/lib/rwa/tradable";
import type { AssetRow } from "./types";

/**
 * Meme / long-tail rows for the Analyst screener, read from the same cached feed pages Swipe uses
 * (Trending, Fresh, Safer picks: GeckoTerminal pools + token info), so the screener adds no extra
 * CoinGecko calls when the feed is warm. Beyond page 1, the first DEEP_PAGES pages of each feed are
 * read from the cache and warmed one page at a time in the background: the long tail grows from a
 * few dozen tokens to a few hundred without a burst of calls.
 */

/** A swipe card as a screener row. Pure; exported for tests. */
export function memeCardToRow(c: FeedCard, route: RouteInfo = PENDING_ROUTE): AssetRow {
  return {
    id: c.mint,
    assetClass: "meme",
    name: c.name,
    symbol: c.symbol,
    imageUrl: c.imageUrl,
    solanaMint: c.mint,
    decimals: c.decimals,
    priceUsd: c.priceUsd,
    change1hPct: c.change1hPct,
    change24hPct: c.change24hPct,
    change7dPct: null,
    marketCapUsd: c.marketCapUsd,
    fdvUsd: c.fdvUsd,
    volume24hUsd: c.volume24hUsd,
    solanaLiquidityUsd: c.liquidityUsd,
    holders: c.holders,
    sparkline7d: null,
    score: {
      kind: "safety",
      version: c.safety.version,
      score: c.safety.score,
      level: c.safety.level,
      flags: c.safety.flags,
      reasons: c.safety.reasons,
    },
    // Same $1 test buy as tokenized assets (Jupiter route + Solana simulation, lib/rwa/tradable):
    // "checking" until it has run, never assumed.
    tradable: route.tradable,
    via: route.via ?? "pool",
    buyStatus: route.buyStatus,
    buyReason: route.buyReason,
    payWith: route.payWith,
    uiMultiplier: route.uiMultiplier,
    transferFeeBps: route.transferFeeBps,
    issuerSiteUrl: null,
    solanaSince: c.poolCreatedAt,
    rwa: null,
    poolAddress: c.poolAddress,
  };
}

const MODES: MemeFeedMode[] = ["trending", "fresh", "safer"];
/** Pages per feed for the long-tail list (20 pools each; CoinGecko serves up to 10). */
export const DEEP_PAGES = 5;
let memo: { at: number; rows: AssetRow[] } | null = null;
const MEMO_MS = 30_000;

/**
 * Unique meme rows from the meme feeds (risky included; the query hides red). Page 1 of each feed
 * is awaited; deeper pages come from the cache and are warmed in the background.
 */
export async function getMemeRows(schedule: Scheduler): Promise<AssetRow[]> {
  if (memo && Date.now() - memo.at < MEMO_MS) return memo.rows;
  const first = await Promise.allSettled(
    MODES.map((mode) => getFeedResponse({ mode, cursor: 1, showRisky: true }, schedule)),
  );
  const sources = MODES.map((m) => feedSource(m, true));
  const deep: [ReturnType<typeof feedSource>, number][] = [];
  for (let page = 2; page <= DEEP_PAGES; page++) for (const s of sources) deep.push([s, page]);
  const cached = await Promise.all(deep.map(([s, p]) => peekPage(s, p)));
  warmPagesInOrder(deep, schedule);

  const byMint = new Map<string, FeedCard>();
  const add = (cards: readonly FeedCard[]) => {
    for (const c of cards) if (!c.rwa && !byMint.has(c.mint)) byMint.set(c.mint, c);
  };
  for (const p of first) if (p.status === "fulfilled") add(p.value.cards);
  for (const page of cached) if (page) add(page.cards);
  const cards = [...byMint.values()];
  // Buy checks: cached results now; unchecked memes join the queue, most liquid first (the rows
  // someone is looking at are bumped to the front by prioritiseRoutes).
  const routes = await peekRoutes(cards.map((c) => c.mint));
  enqueueTradable(
    cards
      .filter((c) => routes.get(c.mint)?.buyStatus === "checking")
      .map((c) => ({ mint: c.mint, priority: (c.liquidityUsd ?? 0) + (c.volume24hUsd ?? 0) / 10 })),
  );
  const rows = cards.map((c) => memeCardToRow(c, routes.get(c.mint)));
  // Don't memoise an empty result (e.g. upstream cooling down): try again next request.
  if (rows.length) memo = { at: Date.now(), rows };
  return rows;
}
