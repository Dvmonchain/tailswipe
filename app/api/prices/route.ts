import { z } from "zod";
import { handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { hasPaidPlan } from "@/lib/coingecko/client";
import { getOnchainSimplePrices, getTokensMulti } from "@/lib/coingecko/endpoints";
import { num } from "@/lib/format";
import { BASE58_ADDRESS } from "@/lib/solana/address";
import type { PricesResponse } from "@/lib/snipes/types";

const Query = z.object({
  mints: z
    .string()
    .transform((s) => [
      ...new Set(
        s
          .split(",")
          .map((m) => m.trim())
          .filter(Boolean),
      ),
    ])
    .pipe(z.array(z.string().regex(BASE58_ADDRESS, "invalid mint")).min(1).max(30)),
});

/** GET /api/prices?mints=a,b — current USD prices via CoinGecko tokens/multi. */
export async function GET(req: Request) {
  const limited = rateLimit(req, "prices", 60);
  if (limited) return limited;
  const q = parseQuery(req.url, Query);
  if (!q.ok) return q.response;
  try {
    // Demo plan: tokens/multi is paid-only, so use the free onchain simple price (price only).
    if (!hasPaidPlan()) {
      const res = await getOnchainSimplePrices(q.data.mints);
      const out: PricesResponse = { prices: {}, updatedAt: new Date().toISOString() };
      for (const [mint, price] of Object.entries(res.data.attributes.token_prices)) {
        out.prices[mint] = { priceUsd: num(price), decimals: null, name: null, symbol: null, imageUrl: null };
      }
      return Response.json(out, { headers: { "cache-control": "no-store" } });
    }
    const res = await getTokensMulti(q.data.mints);
    const out: PricesResponse = { prices: {}, updatedAt: new Date().toISOString() };
    for (const t of res.data) {
      const a = t.attributes;
      out.prices[a.address] = {
        priceUsd: num(a.price_usd),
        decimals: a.decimals ?? null,
        name: a.name ?? null,
        symbol: a.symbol ?? null,
        imageUrl: a.image_url && !a.image_url.includes("missing") ? a.image_url : null,
      };
    }
    return Response.json(out, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return handleError(e);
  }
}
