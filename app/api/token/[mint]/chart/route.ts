import { z } from "zod";
import { handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { CHART_TIMEFRAMES, type ChartResponse } from "@/lib/chart";
import { getOhlcv } from "@/lib/coingecko/endpoints";
import { SolanaAddressSchema } from "@/lib/solana/address";

const Query = z.object({
  tf: z.enum(["1h", "24h", "7d", "30d"]).default("24h"),
  pool: SolanaAddressSchema,
});

/** GET /api/token/[mint]/chart?tf=24h&pool=<poolAddress> — OHLCV for sparkline and detail chart. */
export async function GET(req: Request, ctx: RouteContext<"/api/token/[mint]/chart">) {
  const limited = rateLimit(req, "chart", 120);
  if (limited) return limited;
  const { mint } = await ctx.params;
  if (!SolanaAddressSchema.safeParse(mint).success) {
    return Response.json(
      { error: { code: "BAD_REQUEST", message: "mint: must be a valid Solana address" } },
      { status: 400 },
    );
  }
  const q = parseQuery(req.url, Query);
  if (!q.ok) return q.response;
  const cfg = CHART_TIMEFRAMES[q.data.tf];
  try {
    const res = await getOhlcv(q.data.pool, cfg.timeframe, cfg.aggregate, cfg.limit);
    const candles = res.data.attributes.ohlcv_list
      .filter((r) => r.length >= 6)
      .map((r) => [r[0], r[1], r[2], r[3], r[4], r[5]] as ChartResponse["candles"][number])
      .sort((a, b) => a[0] - b[0]);
    const body: ChartResponse = { tf: q.data.tf, candles };
    return Response.json(body, {
      headers: { "cache-control": "public, max-age=60, stale-while-revalidate=120" },
    });
  } catch (e) {
    return handleError(e);
  }
}
