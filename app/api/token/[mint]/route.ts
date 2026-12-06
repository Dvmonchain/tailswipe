import { z } from "zod";
import { errorResponse, handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { SolanaAddressSchema } from "@/lib/solana/address";
import { getTokenDetail, TokenNotFound } from "@/lib/token/detail";

const Query = z.object({ pool: SolanaAddressSchema.optional() });

/** GET /api/token/:mint?pool= — card + full safety breakdown for one token. */
export async function GET(req: Request, ctx: RouteContext<"/api/token/[mint]">) {
  const limited = rateLimit(req, "token", 60);
  if (limited) return limited;
  const { mint } = await ctx.params;
  if (!SolanaAddressSchema.safeParse(mint).success) {
    return errorResponse(400, "BAD_REQUEST", "mint: must be a valid Solana address");
  }
  const q = parseQuery(req.url, Query);
  if (!q.ok) return q.response;
  try {
    return Response.json(await getTokenDetail(mint, q.data.pool ?? null), {
      headers: { "cache-control": "private, max-age=30" },
    });
  } catch (e) {
    if (e instanceof TokenNotFound) return errorResponse(404, "NOT_FOUND", e.message);
    return handleError(e);
  }
}
