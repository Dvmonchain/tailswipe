import { z } from "zod";
import { handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { searchPools } from "@/lib/coingecko/endpoints";
import { selectCandidates } from "@/lib/feed/pipeline";
import { num } from "@/lib/format";
import type { SearchResponse } from "@/lib/search/types";
import { isSolanaAddress } from "@/lib/solana/address";

const Query = z.object({ q: z.string().trim().min(2, "type at least 2 characters").max(64) });

/** GET /api/search?q= — tokens by name, symbol or address (CoinGecko pool search). */
export async function GET(req: Request) {
  const limited = rateLimit(req, "search", 40);
  if (limited) return limited;
  const parsed = parseQuery(req.url, Query);
  if (!parsed.ok) return parsed.response;
  const { q } = parsed.data;

  try {
    const list = await searchPools(q);
    const results = selectCandidates(list)
      .slice(0, 10)
      .map((c) => {
        const a = c.pool.attributes;
        return {
          mint: c.mint,
          poolAddress: a.address,
          symbol: c.base?.attributes.symbol ?? "?",
          name: c.base?.attributes.name ?? a.name ?? "Unknown",
          imageUrl:
            c.base?.attributes.image_url && c.base.attributes.image_url !== "missing.png"
              ? c.base.attributes.image_url
              : null,
          dex: c.dex?.attributes.name ?? null,
          priceUsd: num(a.base_token_price_usd),
          change24hPct: num(a.price_change_percentage?.h24),
          liquidityUsd: num(a.reserve_in_usd),
          volume24hUsd: num(a.volume_usd?.h24),
        };
      });
    // A pasted mint goes straight to its token page (even if search found nothing).
    const directMint = isSolanaAddress(q)
      ? (results.find((r) => r.mint === q || r.poolAddress === q)?.mint ?? q)
      : null;
    const body: SearchResponse = { query: q, directMint, results };
    return Response.json(body, { headers: { "cache-control": "private, max-age=30" } });
  } catch (e) {
    return handleError(e);
  }
}
