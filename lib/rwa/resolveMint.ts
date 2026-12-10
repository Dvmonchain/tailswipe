import type { AssetClass } from "@/lib/assets/types";
import known from "./knownMints.json";

/**
 * Pure core of resolveAsset(mint) (lib/rwa/resolveAsset.ts): is this Solana mint a tokenized
 * stock, ETF, commodity or pre-IPO token (→ /asset/[id], Asset Quality Score) or not (→ the meme
 * page, Safety Score)?
 *
 * 1. The live universe (CoinGecko /rwas index, rebuilt every 6 hours).
 * 2. knownMints.json: a committed snapshot of every RWA mint on Solana from that same index
 *    (regenerate with `pnpm rwa:snapshot`), so a cold server, a partial build or a shared link
 *    never shows USO or SPY as a memecoin while the index is still loading.
 * 3. While the index is incomplete, a mint with Ondo's vanity "…ondo" address suffix is reported as
 *    pending (wait for the index) rather than guessed either way.
 */

export type RwaClass = Exclude<AssetClass, "meme" | "other">;

export type ResolvedMint =
  | { kind: "rwa"; id: string; assetClass: AssetClass; symbol: string; source: "universe" | "snapshot" }
  | { kind: "rwa_pending" }
  | { kind: "meme" };

/** [coin id, symbol, class, issuer name] */
type KnownEntry = [string, string, string, string | null];
const KNOWN = known as unknown as Record<string, KnownEntry>;

export interface UniverseLike {
  partial: boolean;
  assets: { id: string; solanaMint: string | null; assetClass: AssetClass; symbol: string }[];
}

export function knownMint(mint: string): KnownEntry | null {
  return Object.hasOwn(KNOWN, mint) ? KNOWN[mint] : null;
}

export function knownMintCount(): number {
  return Object.keys(KNOWN).length;
}

export function resolveMintFrom(mint: string, universe: UniverseLike | null): ResolvedMint {
  const live = universe?.assets.find((a) => a.solanaMint === mint);
  if (live && live.assetClass !== "meme")
    return { kind: "rwa", id: live.id, assetClass: live.assetClass, symbol: live.symbol, source: "universe" };
  const k = knownMint(mint);
  if (k) return { kind: "rwa", id: k[0], symbol: k[1], assetClass: k[2] as AssetClass, source: "snapshot" };
  const complete = universe && !universe.partial;
  if (!complete && /ondo$/.test(mint)) return { kind: "rwa_pending" };
  return { kind: "meme" };
}
