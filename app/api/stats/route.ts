import { handleError, rateLimit } from "@/lib/api/http";
import { getStats } from "@/lib/analytics";

/** GET /api/stats: public, anonymous usage counters (all-time and last 7 days). */
export async function GET(req: Request) {
  const limited = rateLimit(req, "stats", 30);
  if (limited) return limited;
  try {
    return Response.json(await getStats(), { headers: { "cache-control": "public, max-age=30" } });
  } catch (e) {
    return handleError(e);
  }
}
