import { after } from "next/server";
import { z } from "zod";
import { handleError, parseQuery, rateLimit } from "@/lib/api/http";
import type { Scheduler } from "@/lib/feed/pipeline";
import { keepRwaWorkAlive } from "@/lib/rwa/background";
import { search } from "@/lib/search/search";

const Query = z.object({ q: z.string().trim().min(2, "type at least 2 characters").max(64) });

/**
 * GET /api/search?q= — memes, long-tail tokens, stocks, ETFs, commodities and pre-IPO tokens on
 * Solana, grouped by class: Tailswipe's CoinGecko-backed index + CoinGecko onchain pool search.
 */
export async function GET(req: Request) {
  const limited = rateLimit(req, "search", 40);
  if (limited) return limited;
  const parsed = parseQuery(req.url, Query);
  if (!parsed.ok) return parsed.response;
  const schedule: Scheduler = (work) => after(() => work.catch(() => {}));
  try {
    const body = await search(parsed.data.q, schedule);
    keepRwaWorkAlive();
    return Response.json(body, {
      headers: { "cache-control": `private, max-age=${body.indexLoading ? 0 : 30}` },
    });
  } catch (e) {
    return handleError(e);
  }
}
