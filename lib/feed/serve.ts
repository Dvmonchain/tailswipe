import "server-only";
import { aiEnabled, getCachedSummaries } from "@/lib/summary/ai";
import { getEnrichedPage, MAX_PAGES, prefetchPage, type Scheduler } from "./pipeline";
import { feedSource, type FeedCard, type FeedResponse, type MemeFeedMode } from "./types";

/** Keep pulling pages until we have at least this many visible cards. */
const MIN_VISIBLE = 6;
/** ...but never more than this many upstream pages per request. */
const MAX_PAGES_PER_REQUEST = 3;

export interface FeedRequest {
  mode: MemeFeedMode;
  cursor: number;
  showRisky: boolean;
  /** Swipe deck's Risky switch: high-risk (red) tokens only. */
  riskyOnly?: boolean;
}

/**
 * One page of the swipe feed, as served by GET /api/feed and streamed into
 * /swipe's HTML. `schedule` runs background refreshes/prefetches.
 */
export async function getFeedResponse(
  { mode, cursor, showRisky, riskyOnly = false }: FeedRequest,
  schedule: Scheduler,
): Promise<FeedResponse> {
  const source = feedSource(mode, showRisky || riskyOnly);
  const cards: FeedCard[] = [];
  let hiddenRisky = 0;
  let page = cursor;
  let hasMore = true;
  for (let fetched = 0; fetched < MAX_PAGES_PER_REQUEST && page <= MAX_PAGES; fetched++, page++) {
    const result = await getEnrichedPage(source, page, schedule);
    hasMore = result.upstreamHadPools;
    for (const c of result.cards) {
      const red = c.safety.level === "red";
      if (riskyOnly) {
        if (red) cards.push(c);
      } else if (!showRisky && red) hiddenRisky++;
      else cards.push(c);
    }
    if (!hasMore || cards.length >= MIN_VISIBLE) {
      page++;
      break;
    }
  }

  if (hasMore) prefetchPage(source, page, schedule);

  // Swap in AI summaries already generated (shared cache). Copies, never mutate cached cards.
  let out = cards;
  if (aiEnabled() && cards.length) {
    const ai = await getCachedSummaries(cards.map((c) => c.poolAddress));
    out = cards.map((c) =>
      ai[c.poolAddress] ? { ...c, summary: ai[c.poolAddress]!, summarySource: "ai" as const } : c,
    );
  }

  return {
    mode,
    cards: out,
    nextCursor: hasMore && page <= MAX_PAGES ? String(page) : null,
    hiddenRisky,
    generatedAt: new Date().toISOString(),
  };
}
