import "server-only";
import { ensureUniverse } from "./resolver";
import { resolveMintFrom, type ResolvedMint } from "./resolveMint";

/**
 * The single answer to "which page does this Solana mint get?", used by every entry point that
 * opens a token by address: /token/[mint] (feed, ticker, watchlist, wallet, shared links) redirects
 * tokenized assets to /asset/[id], and /api/search groups results with it.
 */
export async function resolveAsset(mint: string): Promise<ResolvedMint> {
  const u = await ensureUniverse().catch(() => null);
  return resolveMintFrom(mint, u);
}
