import { handleError, rateLimit } from "@/lib/api/http";
import { searchPools } from "@/lib/coingecko/endpoints";
import { selectCandidates } from "@/lib/feed/pipeline";
import { num } from "@/lib/format";
import { getAllRwaRows } from "@/lib/rwa/serve";
import { ADDRESS_EXAMPLE, pickExamples } from "@/lib/search/examples";
import type { AssetRow } from "@/lib/assets/types";

/** A meme counts as buyable here when its main Solana pool holds real liquidity. */
const MEME_MIN_LIQUIDITY_USD = 50_000;

/** BONK as a minimal meme row, if CoinGecko onchain search shows a liquid BONK pool. */
async function bonkRow(): Promise<AssetRow[]> {
  const top = selectCandidates(await searchPools("BONK")).find(
    (c) => (c.base?.attributes.symbol ?? "").toUpperCase() === "BONK",
  );
  if (!top || (num(top.pool.attributes.reserve_in_usd) ?? 0) < MEME_MIN_LIQUIDITY_USD) return [];
  return [{ assetClass: "meme", symbol: "BONK", solanaMint: top.mint, buyStatus: "buyable" } as AssetRow];
}

/** GET /api/search/examples — placeholder examples that exist and are buyable right now. */
export async function GET(req: Request) {
  const limited = rateLimit(req, "search-examples", 20);
  if (limited) return limited;
  try {
    const [rwa, bonk] = await Promise.all([getAllRwaRows("all"), bonkRow().catch(() => [])]);
    const examples =
      rwa.rows.length || bonk.length ? pickExamples([...rwa.rows, ...bonk]) : [ADDRESS_EXAMPLE];
    return Response.json(
      { examples, indexLoading: rwa.loading },
      { headers: { "cache-control": `public, max-age=${rwa.loading ? 30 : 600}` } },
    );
  } catch (e) {
    return handleError(e);
  }
}
