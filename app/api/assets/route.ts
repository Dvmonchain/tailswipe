import { after } from "next/server";
import { handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { getScreener } from "@/lib/assets/screener";
import { ScreenerQuerySchema, toRowQuery } from "@/lib/assets/screenerQuery";
import type { Scheduler } from "@/lib/feed/pipeline";
import { currentBuild } from "@/lib/rwa/resolver";

// The RWA resolver keeps running after the response; give it room on Vercel.
export const maxDuration = 300;

/**
 * GET /api/assets: the Analyst screener. Memes (cached feeds) and tokenized stocks, ETFs,
 * commodities and pre-IPO tokens (RWA universe), merged into normalised AssetRow[].
 */
export async function GET(req: Request) {
  const limited = rateLimit(req, "assets", 60);
  if (limited) return limited;
  const p = parseQuery(req.url, ScreenerQuerySchema);
  if (!p.ok) return p.response;
  const q = p.data;
  const schedule: Scheduler = (work) => after(() => work.catch(() => {}));
  try {
    const { tab, rq } = toRowQuery(q);
    const res = await getScreener(tab, rq, schedule);
    const build = currentBuild();
    if (build) after(() => build.catch(() => {}));
    const next = q.cursor + q.limit < res.total ? q.cursor + q.limit : null;
    return Response.json(
      { ...res, nextCursor: next, generatedAt: new Date().toISOString() },
      { headers: { "cache-control": `private, max-age=${res.loading ? 0 : 15}` } },
    );
  } catch (e) {
    return handleError(e);
  }
}
