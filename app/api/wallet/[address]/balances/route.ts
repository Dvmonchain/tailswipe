import { errorResponse, handleError, rateLimit } from "@/lib/api/http";
import { SolanaAddressSchema } from "@/lib/solana/address";
import { getWalletBalances } from "@/lib/solana/rpc";

/** GET /api/wallet/:address/balances — SOL (lamports) and USDC (micro-units). */
export async function GET(req: Request, ctx: RouteContext<"/api/wallet/[address]/balances">) {
  const limited = rateLimit(req, "balances", 60);
  if (limited) return limited;
  const { address } = await ctx.params;
  const parsed = SolanaAddressSchema.safeParse(address);
  if (!parsed.success) return errorResponse(400, "BAD_REQUEST", "address: must be a valid Solana address");
  try {
    return Response.json(await getWalletBalances(parsed.data), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return handleError(e);
  }
}
