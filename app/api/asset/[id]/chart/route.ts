import { z } from "zod";
import { errorResponse, handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { CoinIdSchema } from "@/lib/assets/types";
import { ASSET_CHART_TFS, getAssetChart } from "@/lib/rwa/asset";

const Query = z.object({
  tf: z.enum(ASSET_CHART_TFS).default("7d"),
  /** The underlying's CoinGecko RWA id (e.g. "tesla"), for the market-average line. */
  rwa: CoinIdSchema,
});

/** GET /api/asset/[id]/chart?tf=1d|7d|30d|1y&rwa= — token price, plus the market average on paid plans. */
export async function GET(req: Request, ctx: RouteContext<"/api/asset/[id]/chart">) {
  const limited = rateLimit(req, "asset-chart", 120);
  if (limited) return limited;
  const { id } = await ctx.params;
  if (!CoinIdSchema.safeParse(id).success)
    return errorResponse(400, "BAD_REQUEST", "id: not a CoinGecko coin id");
  const q = parseQuery(req.url, Query);
  if (!q.ok) return q.response;
  try {
    const body = await getAssetChart(id, q.data.rwa, q.data.tf);
    return Response.json(body, {
      headers: { "cache-control": "public, max-age=60, stale-while-revalidate=240" },
    });
  } catch (e) {
    return handleError(e);
  }
}
