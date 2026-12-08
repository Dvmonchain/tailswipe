import { z } from "zod";
import { errorResponse, handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { CoinIdSchema } from "@/lib/assets/types";
import { getAssetVenues } from "@/lib/rwa/asset";

const Query = z.object({
  /** The underlying's CoinGecko RWA id (e.g. "tesla"). */
  rwa: CoinIdSchema,
});

/**
 * GET /api/asset/[id]/venues?rwa= — exchanges and DEXes where tokenized versions of this underlying
 * trade. CoinGecko paid plans only: on Demo it answers 403 "Available with CoinGecko Pro/Analyst plan".
 */
export async function GET(req: Request, ctx: RouteContext<"/api/asset/[id]/venues">) {
  const limited = rateLimit(req, "asset-venues", 60);
  if (limited) return limited;
  const { id } = await ctx.params;
  if (!CoinIdSchema.safeParse(id).success)
    return errorResponse(400, "BAD_REQUEST", "id: not a CoinGecko coin id");
  const q = parseQuery(req.url, Query);
  if (!q.ok) return q.response;
  try {
    const venues = await getAssetVenues(q.data.rwa);
    return Response.json({ venues }, { headers: { "cache-control": "public, max-age=300" } });
  } catch (e) {
    return handleError(e);
  }
}
