import { z } from "zod";
import { handleError, parseBody, rateLimit } from "@/lib/api/http";
import { getCachedCard, summaryInputFromCard } from "@/lib/feed/pipeline";
import { BASE58_ADDRESS } from "@/lib/solana/address";
import { aiEnabled, aiSummaries } from "@/lib/summary/ai";
import type { SummaryResponse } from "@/lib/summary/types";

const Body = z.object({
  pools: z.array(z.string().regex(BASE58_ADDRESS)).min(1).max(6),
});

/**
 * POST /api/summary { pools } → { summaries: { [pool]: text }, enabled }.
 * Only summarises cards this server built itself (from CoinGecko data), so
 * callers can't inject their own text into the prompt. Unknown pools are skipped.
 */
export async function POST(req: Request) {
  const limited = rateLimit(req, "summary", 30);
  if (limited) return limited;
  const b = await parseBody(req, Body);
  if (!b.ok) return b.response;
  if (!aiEnabled()) return Response.json({ summaries: {}, enabled: false } satisfies SummaryResponse);
  try {
    const cards = (await Promise.all([...new Set(b.data.pools)].map(getCachedCard))).filter((c) => c != null);
    const summaries = await aiSummaries(cards.map(summaryInputFromCard));
    return Response.json({ summaries, enabled: true } satisfies SummaryResponse, {
      headers: { "cache-control": "no-store" },
    });
  } catch (e) {
    return handleError(e);
  }
}
