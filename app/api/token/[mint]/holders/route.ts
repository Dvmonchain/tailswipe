import { errorResponse, handleError, rateLimit } from "@/lib/api/http";
import { SolanaAddressSchema } from "@/lib/solana/address";
import { getTokenHolders } from "@/lib/token/detail";

/** GET /api/token/:mint/holders — top 20 holders (CoinGecko top_holders). */
export async function GET(req: Request, ctx: RouteContext<"/api/token/[mint]/holders">) {
  const limited = rateLimit(req, "holders", 30);
  if (limited) return limited;
  const { mint } = await ctx.params;
  if (!SolanaAddressSchema.safeParse(mint).success) {
    return errorResponse(400, "BAD_REQUEST", "mint: must be a valid Solana address");
  }
  try {
    return Response.json(
      { holders: await getTokenHolders(mint) },
      { headers: { "cache-control": "private, max-age=300" } },
    );
  } catch (e) {
    return handleError(e);
  }
}
