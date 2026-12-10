import "server-only";
import { peekPage, warmPagesInOrder, type Scheduler } from "@/lib/feed/pipeline";
import { getFeedResponse } from "@/lib/feed/serve";
import { feedSource, type FeedCard, type MemeFeedMode } from "@/lib/feed/types";
import type { AssetRow } from "./types";

/**
 * Meme / long-tail rows for the Analyst screener, read from the same cached feed pages Swipe uses
 * (Trending, Fresh, Safer picks: GeckoTerminal pools + token info), so the screener adds no extra
 * CoinGecko calls when the feed is warm. Beyond page 1, the first DEEP_PAGES pages of each feed are
 * read from the cache and warmed one page at a time in the background: the long tail grows from a
 * few dozen tokens to a few hundred without a burst of calls.
 */

/** A swipe card as a screener row. Pure; exported for tests. */
export function memeCardToRow(c: FeedCard): AssetRow {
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
    // Memes come from live Solana DEX pools; Jupiter quotes them at buy time.
    tradable: true,
    via: "pool",
    buyStatus: "buyable",
    buyReason: "ok_unsimulated",
    payWith: ["SOL", "USDC"],
    uiMultiplier: 1,
    transferFeeBps: 0,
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

  const byMint = new Map<string, AssetRow>();
  const add = (cards: readonly FeedCard[]) => {
    for (const c of cards) if (!c.rwa && !byMint.has(c.mint)) byMint.set(c.mint, memeCardToRow(c));
  };
  for (const p of first) if (p.status === "fulfilled") add(p.value.cards);
  for (const page of cached) if (page) add(page.cards);
  const rows = [...byMint.values()];
  // Don't memoise an empty result (e.g. upstream cooling down): try again next request.
  if (rows.length) memo = { at: Date.now(), rows };
  return rows;
}
