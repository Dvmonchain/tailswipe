import { after } from "next/server";
import { errorResponse, handleError, rateLimit } from "@/lib/api/http";
import { CoinIdSchema } from "@/lib/assets/types";
import { getAssetDetail } from "@/lib/rwa/asset";
import { currentBuild } from "@/lib/rwa/resolver";

// The tokenized-asset build may keep running in after(); give it room.
export const maxDuration = 300;

/** GET /api/asset/[id] — one tokenized stock/ETF/commodity token: row, swipe card, other versions. */
export async function GET(req: Request, ctx: RouteContext<"/api/asset/[id]">) {
  const limited = rateLimit(req, "asset", 60);
  if (limited) return limited;
  const { id } = await ctx.params;
  if (!CoinIdSchema.safeParse(id).success)
    return errorResponse(400, "BAD_REQUEST", "id: not a CoinGecko coin id");
  try {
    const r = await getAssetDetail(id);
    const build = currentBuild();
    if (build) after(() => build.catch(() => {}));
    if (r.status === "not_found") return errorResponse(404, "NOT_FOUND", "No tokenized asset with this id.");
    if (r.status === "loading") {
      return Response.json({ loading: true }, { status: 202, headers: { "cache-control": "no-store" } });
    }
    return Response.json(r.detail, { headers: { "cache-control": "private, max-age=30" } });
  } catch (e) {
    return handleError(e);
  }
}
