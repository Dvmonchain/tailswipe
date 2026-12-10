import { after } from "next/server";
import { keepRwaWorkAlive } from "@/lib/rwa/background";
import { z } from "zod";
import { trackSoon } from "@/lib/analytics";
import { handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { AssetTabSchema } from "@/lib/assets/types";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";
import { MAX_PAGES, type Scheduler } from "@/lib/feed/pipeline";
import { getSwipeFeed, MEME_MODES, RWA_MODES } from "@/lib/feed/swipe";

const Query = z
  .object({
    assetClass: AssetTabSchema.default("meme"),
    mode: z.enum([...MEME_MODES, ...RWA_MODES]).optional(),
    cursor: z.coerce.number().int().min(1).max(MAX_PAGES).default(1),
    // Accepted for API completeness; prices are returned in USD and converted on the client.
    currency: z.enum(SUPPORTED_CURRENCIES).optional(),
    showRisky: z
      .enum(["true", "false", "1", "0"])
      .default("false")
      .transform((v) => v === "true" || v === "1"),
    // The swipe deck's Risky switch: high-risk tokens only.
    riskyOnly: z
      .enum(["true", "false", "1", "0"])
      .default("false")
      .transform((v) => v === "true" || v === "1"),
    viewOnly: z
      .enum(["true", "false", "1", "0"])
      .default("false")
      .transform((v) => v === "true" || v === "1"),
  })
  .refine(
    (q) =>
      !q.mode ||
      (q.assetClass === "meme" || q.assetClass === "all"
        ? (MEME_MODES as readonly string[]).includes(q.mode)
        : (RWA_MODES as readonly string[]).includes(q.mode)),
    { message: "mode does not match assetClass", path: ["mode"] },
  );

// The tokenized-asset build may keep running in after(); give it room.
export const maxDuration = 300;

/**
 * GET /api/feed?assetClass=all|meme|stock|etf|commodity|pre_ipo&mode=&cursor=&showRisky=
 * meme/all take trending|fresh|safer; the RWA classes take movers|liquid|newest.
 */
export async function GET(req: Request) {
  const limited = rateLimit(req, "feed", 60);
  if (limited) return limited;
  const q = parseQuery(req.url, Query);
  if (!q.ok) return q.response;

  // Background refreshes/prefetches keep running after the response is sent.
  const schedule: Scheduler = (work) => after(() => work.catch(() => {}));

  try {
    const body = await getSwipeFeed(q.data, schedule);
    keepRwaWorkAlive();
    trackSoon("feed_served");
    // A still-building tokenized-asset list shouldn't be cached by the browser.
    return Response.json(body, { headers: { "cache-control": `private, max-age=${body.loading ? 0 : 15}` } });
  } catch (e) {
    return handleError(e);
  }
}
