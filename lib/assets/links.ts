import type { AssetRow } from "./types";

/** Where a screener row opens: memes → /token/[mint], tokenized assets → /asset/[id]. */
export function assetHref(
  r: Pick<AssetRow, "id" | "assetClass" | "solanaMint" | "poolAddress" | "rwa">,
): string {
  if (r.assetClass === "meme" && r.solanaMint) {
    return `/token/${r.solanaMint}${r.poolAddress ? `?pool=${r.poolAddress}` : ""}`;
  }
  // View-only (non-Solana) rows are keyed "rwa:<id>"; the asset page accepts the RWA id.
  if (!r.solanaMint && r.rwa) return `/asset/${r.rwa.rwaId}`;
  return `/asset/${r.id}`;
}

/** Short tradability label for tables and cards. */
export function tradableLabel(r: Pick<AssetRow, "tradable" | "solanaMint" | "via">): {
  text: string;
  tone: "good" | "warn" | "muted" | "bad";
} {
  if (!r.solanaMint) return { text: "Not on Solana · view only", tone: "muted" };
  if (r.tradable === true) return { text: r.via === "rfq" ? "Jupiter · RFQ" : "Jupiter", tone: "good" };
  if (r.tradable === "market_closed") return { text: "Market hours", tone: "warn" };
  if (r.tradable === "pending") return { text: "Checking…", tone: "muted" };
  return { text: "No route now", tone: "bad" };
}
