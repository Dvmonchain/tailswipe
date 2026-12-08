import { after } from "next/server";
import { z } from "zod";
import { handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { AssetTabSchema } from "@/lib/assets/types";
import { currentBuild } from "@/lib/rwa/resolver";
import { getRwaRows, SORT_KEYS } from "@/lib/rwa/serve";

// The RWA resolver keeps running after the response; give it room on Vercel.
export const maxDuration = 300;

const Query = z.object({
  class: AssetTabSchema.default("all"),
  level: z.enum(["green", "yellow", "red"]).optional(),
  q: z.string().trim().max(64).optional(),
  issuer: z.string().trim().max(80).optional(),
  minLiquidity: z.coerce.number().min(0).optional(),
  minVolume: z.coerce.number().min(0).optional(),
  solanaOnly: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
  showRisky: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
  sort: z.enum(SORT_KEYS).default("volume"),
  dir: z.enum(["asc", "desc"]).default("desc"),
  cursor: z.coerce.number().int().min(0).max(10_000).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

/** GET /api/assets: the screener (Analyst mode). Returns normalised AssetRow[]. */
export async function GET(req: Request) {
  const limited = rateLimit(req, "assets", 60);
  if (limited) return limited;
  const p = parseQuery(req.url, Query);
  if (!p.ok) return p.response;
  const q = p.data;
  try {
    const res = await getRwaRows({
      tab: q.class,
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
    });
    const build = currentBuild();
    if (build) after(() => build.catch(() => {}));
    const next = q.cursor + q.limit < res.total ? q.cursor + q.limit : null;
    return Response.json(
      { ...res, nextCursor: next, generatedAt: new Date().toISOString() },
      { headers: { "cache-control": "private, max-age=15" } },
    );
  } catch (e) {
    return handleError(e);
  }
}
