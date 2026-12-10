import { z } from "zod";
import { handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { getCache } from "@/lib/cache";
import { env } from "@/lib/env";
import { jupOrder } from "@/lib/jupiter/client";
import { getRates } from "@/lib/rates";
import { SolanaAddressSchema } from "@/lib/solana/address";
import { MAX_IMPACT_PCT, MIN_BUY_USD, searchMaxSize } from "@/lib/swap/amount";
import { SOL_MINT, USDC_MINT } from "@/lib/swap/constants";

const Query = z.object({
  inputMint: z.enum([SOL_MINT, USDC_MINT]),
  outputMint: SolanaAddressSchema,
  /** The amount (USD) that was quoted above the impact limit: the search's upper bound. */
  hiUsd: z.coerce.number().min(MIN_BUY_USD).max(10_000_000),
});

const TTL_SECONDS = 60;
/** Quotes are spaced to stay inside Jupiter's limit (keyless is about 1 per second). */
const GAP_MS = env.JUPITER_API_KEY ? 250 : 1_100;
const inflight = new Map<string, Promise<number | null>>();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * GET /api/swap/max: the largest buy (USD) whose Jupiter price impact stays at or under 3%, found
 * by bisecting quotes between $1 and `hiUsd`. Cached 60 s per asset and pay token; concurrent
 * requests share one search. At most 9 quotes, spaced out.
 */
export async function GET(req: Request) {
  const limited = rateLimit(req, "swap-max", 6);
  if (limited) return limited;
  const q = parseQuery(req.url, Query);
  if (!q.ok) return q.response;
  const { inputMint, outputMint, hiUsd } = q.data;
  const key = `jup:max:${inputMint}:${outputMint}`;
  try {
    const hit = await getCache().get<{ maxUsd: number | null }>(key);
    if (hit) return Response.json({ ...hit, maxImpactPct: MAX_IMPACT_PCT, cached: true });

    let search = inflight.get(key);
    if (!search) {
      search = (async () => {
        const solPrice = inputMint === SOL_MINT ? (await getRates()).sol.priceUsd : 1;
        let first = true;
        return searchMaxSize(
          async (usd) => {
            if (!first) await wait(GAP_MS);
            first = false;
            const amount =
              inputMint === USDC_MINT ? Math.floor(usd * 1e6) : Math.floor((usd / solPrice) * 1e9);
            try {
              const o = await jupOrder({ inputMint, outputMint, amount: String(amount) });
              const failed = (typeof o.errorCode === "number" && o.errorCode !== 0) || !o.outAmount;
              return failed || o.priceImpact == null ? null : Math.abs(o.priceImpact);
            } catch {
              return null;
            }
          },
          { lo: MIN_BUY_USD, hi: hiUsd, maxSteps: 8 },
        );
      })().finally(() => inflight.delete(key));
      inflight.set(key, search);
    }
    const maxUsd = await search;
    await getCache().set(key, { maxUsd }, TTL_SECONDS);
    return Response.json({ maxUsd, maxImpactPct: MAX_IMPACT_PCT, cached: false });
  } catch (e) {
    return handleError(e);
  }
}
