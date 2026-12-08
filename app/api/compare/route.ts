import { after } from "next/server";
import { z } from "zod";
import { errorResponse, handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { COMPARE_TFS, parseCompareIds } from "@/lib/compare/series";
import { getCompare } from "@/lib/compare/server";
import type { Scheduler } from "@/lib/feed/pipeline";

export const maxDuration = 300;

const Query = z.object({
  ids: z.string().max(400),
  tf: z.enum(COMPARE_TFS).default("7d"),
});

/** GET /api/compare?ids=a,b,c&tf=1d|7d|30d — up to 3 assets with % change lines on one axis. */
export async function GET(req: Request) {
  const limited = rateLimit(req, "compare", 60);
  if (limited) return limited;
  const q = parseQuery(req.url, Query);
  if (!q.ok) return q.response;
  const ids = parseCompareIds(q.data.ids);
  if (ids.length < 1 || ids.some((id) => !/^[\w:.-]{1,100}$/.test(id))) {
    return errorResponse(400, "BAD_REQUEST", "ids: 1 to 3 asset ids, comma separated");
  }
  const schedule: Scheduler = (work) => after(() => work.catch(() => {}));
  try {
    const body = await getCompare(ids, q.data.tf, schedule);
    return Response.json(body, { headers: { "cache-control": "private, max-age=30" } });
  } catch (e) {
    return handleError(e);
  }
}
