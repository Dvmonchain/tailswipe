import type { AssetRow } from "@/lib/assets/types";

/**
 * Rotating search-placeholder examples. Each is shown only when Tailswipe's index has a matching
 * token on Solana that can be bought right now, so the placeholder never suggests a dead search.
 */
export const EXAMPLE_CANDIDATES: { text: string; test: (r: AssetRow) => boolean }[] = [
  { text: "Tesla", test: (r) => r.assetClass === "stock" && r.rwa?.underlying === "TSLA" },
  { text: "gold", test: (r) => r.assetClass === "commodity" && r.rwa?.underlying === "XAU" },
  {
    text: "S&P 500",
    test: (r) => r.assetClass === "etf" && ["SPY", "VOO", "IVV"].includes(r.rwa?.underlying ?? ""),
  },
  { text: "BONK", test: (r) => r.assetClass === "meme" && r.symbol.toUpperCase() === "BONK" },
];

/** The address example needs no token. */
export const ADDRESS_EXAMPLE = "paste an address";

export function pickExamples(rows: readonly AssetRow[]): string[] {
  const live = EXAMPLE_CANDIDATES.filter((c) =>
    rows.some((r) => r.solanaMint && (r.assetClass === "meme" || r.buyStatus === "buyable") && c.test(r)),
  ).map((c) => c.text);
  return [...live, ADDRESS_EXAMPLE];
}
