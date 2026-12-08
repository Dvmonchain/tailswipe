import { after } from "next/server";
import { z } from "zod";
import { handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { SORT_KEYS } from "@/lib/assets/query";
import { getScreener } from "@/lib/assets/screener";
import { AssetTabSchema } from "@/lib/assets/types";
import type { Scheduler } from "@/lib/feed/pipeline";
import { currentBuild } from "@/lib/rwa/resolver";

// The RWA resolver keeps running after the response; give it room on Vercel.
export const maxDuration = 300;

const bool = z
  .enum(["true", "false"])
  .default("false")
  .transform((v) => v === "true");

const Query = z.object({
  class: AssetTabSchema.default("all"),
  level: z.enum(["green", "yellow", "red"]).optional(),
  q: z.string().trim().max(64).optional(),
  issuer: z.string().trim().max(80).optional(),
  minLiquidity: z.coerce.number().min(0).optional(),
  minVolume: z.coerce.number().min(0).optional(),
  solanaOnly: bool,
  showRisky: bool,
  sort: z.enum(SORT_KEYS).default("volume"),
  dir: z.enum(["asc", "desc"]).default("desc"),
  cursor: z.coerce.number().int().min(0).max(10_000).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

/**
 * GET /api/assets: the Analyst screener. Memes (cached feeds) and tokenized stocks, ETFs,
 * commodities and pre-IPO tokens (RWA universe), merged into normalised AssetRow[].
 */
export async function GET(req: Request) {
  const limited = rateLimit(req, "assets", 60);
  if (limited) return limited;
  const p = parseQuery(req.url, Query);
  if (!p.ok) return p.response;
  const q = p.data;
  const schedule: Scheduler = (work) => after(() => work.catch(() => {}));
  try {
    const res = await getScreener(
      q.class,
      {
        level: q.level,
        search: q.q,
        issuer: q.issuer,
        minLiquidity: q.minLiquidity,
        minVolume: q.minVolume,
        solanaOnly: q.solanaOnly,
        showRisky: q.showRisky,
        sort: q.sort,
        dir: q.dir,
        offset: q.cursor,
        limit: q.limit,
      },
      schedule,
    );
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
