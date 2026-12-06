import { after } from "next/server";
import { z } from "zod";
import { trackSoon } from "@/lib/analytics";
import { handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";
import { MAX_PAGES, type Scheduler } from "@/lib/feed/pipeline";
import { getFeedResponse } from "@/lib/feed/serve";

const Query = z.object({
  mode: z.enum(["trending", "fresh", "safer"]).default("trending"),
  cursor: z.coerce.number().int().min(1).max(MAX_PAGES).default(1),
  // Accepted for API completeness; prices are returned in USD and converted on the client.
  currency: z.enum(SUPPORTED_CURRENCIES).optional(),
  showRisky: z
    .enum(["true", "false", "1", "0"])
    .default("false")
    .transform((v) => v === "true" || v === "1"),
});

/** GET /api/feed?mode=trending|fresh|safer&cursor=&currency=&showRisky= */
export async function GET(req: Request) {
  const limited = rateLimit(req, "feed", 60);
  if (limited) return limited;
  const q = parseQuery(req.url, Query);
  if (!q.ok) return q.response;

  // Background refreshes/prefetches keep running after the response is sent.
  const schedule: Scheduler = (work) => after(() => work.catch(() => {}));

  try {
    const body = await getFeedResponse(q.data, schedule);
    trackSoon("feed_served");
    return Response.json(body, { headers: { "cache-control": "private, max-age=15" } });
  } catch (e) {
    return handleError(e);
  }
}
