import { after } from "next/server";
import { z } from "zod";
import { handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";
import { getEnrichedPage, MAX_PAGES, prefetchPage, type Scheduler } from "@/lib/feed/pipeline";
import { aiEnabled, getCachedSummaries } from "@/lib/summary/ai";
import { feedSource, type FeedCard, type FeedResponse } from "@/lib/feed/types";

const Query = z.object({
  mode: z.enum(["trending", "fresh", "safer"]).default("trending"),
  cursor: z.coerce.number().int().min(1).max(MAX_PAGES).default(1),
  // Accepted for API completeness; prices are returned in USD and converted on the client.
  currency: z.enum(SUPPORTED_CURRENCIES).optional(),
  showRisky: z
    .enum(["true", "false", "1", "0"])
    .default("false")
    .transform((v) => v === "true" || v === "1"),
});

/** Keep pulling pages until we have at least this many visible cards. */
const MIN_VISIBLE = 6;
/** ...but never more than this many upstream pages per request. */
const MAX_PAGES_PER_REQUEST = 3;

/** GET /api/feed?mode=trending|fresh|safer&cursor=&currency=&showRisky= */
export async function GET(req: Request) {
  const limited = rateLimit(req, "feed", 60);
  if (limited) return limited;
  const q = parseQuery(req.url, Query);
  if (!q.ok) return q.response;
  const { mode, cursor, showRisky } = q.data;
  const source = feedSource(mode, showRisky);

  // Background refreshes/prefetches keep running after the response is sent.
  const schedule: Scheduler = (work) => after(() => work.catch(() => {}));

  try {
    const cards: FeedCard[] = [];
    let hiddenRisky = 0;
    let page = cursor;
    let hasMore = true;
    for (let fetched = 0; fetched < MAX_PAGES_PER_REQUEST && page <= MAX_PAGES; fetched++, page++) {
      const result = await getEnrichedPage(source, page, schedule);
      hasMore = result.upstreamHadPools;
      for (const c of result.cards) {
        if (!showRisky && c.safety.level === "red") hiddenRisky++;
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
      out = cards.map((c) => (ai[c.poolAddress] ? { ...c, summary: ai[c.poolAddress]!, summarySource: "ai" as const } : c));
    }

    const body: FeedResponse = {
      mode,
      cards: out,
      nextCursor: hasMore && page <= MAX_PAGES ? String(page) : null,
      hiddenRisky,
      generatedAt: new Date().toISOString(),
    };
    return Response.json(body, { headers: { "cache-control": "private, max-age=15" } });
  } catch (e) {
    return handleError(e);
  }
}
