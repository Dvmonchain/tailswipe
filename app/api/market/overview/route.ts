import { handleError, rateLimit } from "@/lib/api/http";
import { getMarketOverview } from "@/lib/market/overview";

/** GET /api/market/overview — Analyst market strip (global, DeFi, fear & greed, tokenized totals). */
export async function GET(req: Request) {
  const limited = rateLimit(req, "market-overview", 60);
  if (limited) return limited;
  try {
    const body = await getMarketOverview();
    return Response.json(body, {
      headers: { "cache-control": "public, max-age=60, stale-while-revalidate=300" },
    });
  } catch (e) {
    return handleError(e);
  }
}
