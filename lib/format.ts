/** Pure display helpers shared by server and client. */

/** $240K, $1.2M, $850 — compact USD for reasons and stat rows. */
export function formatUsdCompact(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1e9) return `${sign}$${trimNum(abs / 1e9)}B`;
  if (abs >= 1e6) return `${sign}$${trimNum(abs / 1e6)}M`;
  if (abs >= 1e3) return `${sign}$${trimNum(abs / 1e3)}K`;
  return `${sign}$${Math.round(abs)}`;
}

function trimNum(x: number): string {
  return x >= 100 ? Math.round(x).toString() : x.toFixed(1).replace(/\.0$/, "");
}

/** "45 minutes", "3 hours", "2 days", "5 months". */
export function formatAgeHours(hours: number, short = false): string {
  if (hours < 1) {
    const m = Math.max(1, Math.round(hours * 60));
    return short ? `${m}m` : `${m} minute${m === 1 ? "" : "s"}`;
  }
  if (hours < 48) {
    const h = Math.round(hours);
    return short ? `${h}h` : `${h} hour${h === 1 ? "" : "s"}`;
  }
  const d = Math.round(hours / 24);
  if (d < 60) return short ? `${d}d` : `${d} days`;
  const mo = Math.round(d / 30);
  return short ? `${mo}mo` : `${mo} months`;
}

/** Compact integer: 1,353 → "1.4K". */
export function formatCountCompact(n: number): string {
  if (n >= 1e6) return `${trimNum(n / 1e6)}M`;
  if (n >= 1e3) return `${trimNum(n / 1e3)}K`;
  return String(Math.round(n));
}

/** Parses CoinGecko numeric strings ("123.45", null, "") into number | null. */
export function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Server-generated text (safety reasons, template summaries) embeds USD amounts
 * as tokens so the client can render them in the user's currency:
 * "Liquidity {{usd:16300}} — thin" → "Liquidity ₦22M — thin".
 */
export const usdToken = (n: number) => `{{usd:${Math.round(n)}}}`;

const TOKEN_RE = /\{\{usd:(-?\d+(?:\.\d+)?)\}\}/g;

export function renderMoneyTokens(text: string, fmt: (usd: number) => string): string {
  return text.replace(TOKEN_RE, (_, n: string) => fmt(Number(n)));
}
