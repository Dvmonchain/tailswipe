import "server-only";
import type { Scheduler } from "@/lib/feed/pipeline";
import { getFeedResponse } from "@/lib/feed/serve";
import type { FeedCard, MemeFeedMode } from "@/lib/feed/types";
import type { AssetRow } from "./types";

/**
 * Meme / long-tail rows for the Analyst screener, read from the same cached feed pages Swipe uses
 * (Trending, Fresh, Safer picks: GeckoTerminal pools + token info), so the screener adds no extra
 * CoinGecko calls when the feed is warm.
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
    rwa: null,
    poolAddress: c.poolAddress,
  };
}

const MODES: MemeFeedMode[] = ["trending", "fresh", "safer"];
let memo: { at: number; rows: AssetRow[] } | null = null;
const MEMO_MS = 30_000;

/** Unique meme rows from the first page of each meme feed (risky included; the query hides red). */
export async function getMemeRows(schedule: Scheduler): Promise<AssetRow[]> {
  if (memo && Date.now() - memo.at < MEMO_MS) return memo.rows;
  const pages = await Promise.allSettled(
    MODES.map((mode) => getFeedResponse({ mode, cursor: 1, showRisky: true }, schedule)),
  );
  const byMint = new Map<string, AssetRow>();
  for (const p of pages) {
    if (p.status !== "fulfilled") continue;
    for (const c of p.value.cards) if (!c.rwa && !byMint.has(c.mint)) byMint.set(c.mint, memeCardToRow(c));
  }
  const rows = [...byMint.values()];
  // Don't memoise an empty result (e.g. upstream cooling down): try again next request.
  if (rows.length) memo = { at: Date.now(), rows };
  return rows;
}
