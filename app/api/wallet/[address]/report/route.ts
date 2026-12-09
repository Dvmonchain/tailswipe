import { errorResponse, handleError, rateLimit } from "@/lib/api/http";
import { SolanaAddressSchema } from "@/lib/solana/address";
import { getWalletReport } from "@/lib/wallet/report";

/** GET /api/wallet/:address/report — CoinGecko wallet PnL + quick risk check of holdings. Any wallet, read-only. */
export async function GET(req: Request, ctx: RouteContext<"/api/wallet/[address]/report">) {
  const limited = rateLimit(req, "wallet-report", 20);
  if (limited) return limited;
  const { address } = await ctx.params;
  const parsed = SolanaAddressSchema.safeParse(address);
  if (!parsed.success) return errorResponse(400, "BAD_REQUEST", "address: must be a valid Solana address");
  try {
    return Response.json(await getWalletReport(parsed.data), {
      headers: { "cache-control": "private, max-age=30" },
    });
  } catch (e) {
    return handleError(e);
  }
}
