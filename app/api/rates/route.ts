import { handleError, rateLimit } from "@/lib/api/http";
import { getRates } from "@/lib/rates";

/** GET /api/rates — USD→fiat multipliers + SOL price. */
export async function GET(req: Request) {
  const limited = rateLimit(req, "rates", 60);
  if (limited) return limited;
  try {
    return Response.json(await getRates(), {
      headers: { "cache-control": "public, max-age=30, stale-while-revalidate=300" },
    });
  } catch (e) {
    return handleError(e);
  }
}
