import { after } from "next/server";
import { handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { ScreenerQuerySchema, toRowQuery } from "@/lib/assets/screenerQuery";
import { getScreener } from "@/lib/assets/screener";
import { rowsToCsv } from "@/lib/export/csv";
import type { Scheduler } from "@/lib/feed/pipeline";

export const maxDuration = 300;

/** Most rows one export returns (the whole screener is ~1,500 today). */
const EXPORT_MAX = 5_000;

/**
 * GET /api/export.csv?<screener filters> — every row matching the screener filters (not just the
 * visible page) as CSV. First line: "# Data by CoinGecko API — exported <timestamp UTC>".
 */
export async function GET(req: Request) {
  const limited = rateLimit(req, "export", 10);
  if (limited) return limited;
  const p = parseQuery(req.url, ScreenerQuerySchema);
  if (!p.ok) return p.response;
  const schedule: Scheduler = (work) => after(() => work.catch(() => {}));
  try {
    const { tab, rq } = toRowQuery(p.data, { offset: 0, limit: EXPORT_MAX });
    const res = await getScreener(tab, rq, schedule);
    const now = new Date();
    const stamp = now.toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "-");
    return new Response(rowsToCsv(res.rows, now), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="tailswipe-${tab}-${stamp}Z.csv"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    return handleError(e);
  }
}
