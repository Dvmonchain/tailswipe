/**
 * Display names for tokenized assets: drop the issuer suffix CoinGecko appends when the issuer
 * badge already says it, e.g. "State Street SPDR S&P 500 ETF Trust (Backpack Securities)" →
 * "State Street SPDR S&P 500 ETF Trust" next to a Backpack Securities badge.
 *
 * The suffixes are derived from the issuer's own name (from /rwas/issuers/list), not hard-coded:
 * a trailing "(…)" or " - …" that mentions the issuer (or just says "Tokenized" / "Pre-IPO"), and a
 * trailing brand word such as "xStock" (issuer xStocks) or "PreStocks" (issuer PreStocks).
 * The full CoinGecko name is kept as `fullName` for the Market → Name row and the tooltip.
 */

/** Distinctive words of an issuer name: "Backpack Securities" → ["backpack"], "xStocks" → ["xstocks", "xstock"]. */
function issuerWords(issuer: string): string[] {
  const generic = new Set([
    "securities",
    "finance",
    "global",
    "group",
    "capital",
    "ltd",
    "limited",
    "inc",
    "holdings",
    "tokenized",
    "pre-ipo",
    "assets",
    "the",
  ]);
  const words = issuer
    .toLowerCase()
    .split(/[^a-z0-9-]+/)
    .filter((w) => w.length >= 3 && !generic.has(w));
  return words.flatMap((w) => (w.endsWith("s") ? [w, w.slice(0, -1)] : [w]));
}

const GENERIC_SUFFIX = /tokeni[sz]ed|pre-?ipo/i;

export function displayName(name: string, issuer: string | null | undefined): string {
  if (!issuer) return name;
  const words = issuerWords(issuer);
  if (words.length === 0) return name;
  const mentions = (s: string) => {
    const l = s.toLowerCase();
    return words.some((w) => l.includes(w)) || GENERIC_SUFFIX.test(s);
  };
  let out = name.trim();
  // "Tesla (Ondo Tokenized Stock)" / "OpenAI (Republic Pre-IPO)" / "SPY (Backpack Securities)"
  const paren = out.match(/^(.*\S)\s*\(([^()]*)\)$/);
  if (paren && mentions(paren[2])) out = paren[1];
  // "United States Oil Fund - Backpack Securities"
  const dash = out.match(/^(.*\S)\s+[-–—]\s+([^-–—]+)$/);
  if (dash && mentions(dash[2])) out = dash[1];
  // "Tesla xStock" (xStocks) / "OpenAI PreStocks" (PreStocks): a trailing brand word
  const last = out.match(/^(.*\S)\s+(\S+)$/);
  if (last && words.includes(last[2].toLowerCase())) out = last[1];
  // Never strip down to nothing or a stub.
  return out.length >= 2 ? out : name;
}
