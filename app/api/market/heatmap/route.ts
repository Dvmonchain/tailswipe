import { z } from "zod";
import { handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { HEAT_GROUPS } from "@/lib/market/categories";
import { getHeatmap } from "@/lib/market/heatmap";

const Query = z.object({ group: z.enum(HEAT_GROUPS).default("tokenized") });

/** GET /api/market/heatmap?group=tokenized|memes|sectors — category market caps and 24h change. */
export async function GET(req: Request) {
  const limited = rateLimit(req, "heatmap", 60);
  if (limited) return limited;
  const q = parseQuery(req.url, Query);
  if (!q.ok) return q.response;
  try {
    const body = await getHeatmap(q.data.group);
    return Response.json(body, { headers: { "cache-control": "public, max-age=120" } });
  } catch (e) {
    return handleError(e);
  }
}
