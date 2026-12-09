import type { AssetRow } from "@/lib/assets/types";
import { tradableLabel } from "@/lib/assets/links";
import { BUY_STATUS_FILTER_LABEL } from "@/lib/rwa/buyUi";

/** First line of every export (CoinGecko attribution + when). */
export function csvAttribution(now: Date) {
  const ts = now
    .toISOString()
    .replace("T", " ")
    .replace(/\.\d+Z$/, " UTC");
  return `# Data by CoinGecko API — exported ${ts}`;
}

/**
 * One CSV cell. Quotes when needed, and defuses spreadsheet formulas: a text cell starting with
 * = + - @ (or a tab/CR) gets a leading apostrophe so Excel/Sheets never run it. Numbers pass as is.
 */
export function csvCell(v: string | number | boolean | null | undefined): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const LEVEL_WORD = {
  safety: { green: "Safer", yellow: "Caution", red: "High risk" },
  quality: { green: "Strong", yellow: "Fair", red: "Weak" },
} as const;

const COLUMNS: { head: string; get: (r: AssetRow) => string | number | boolean | null | undefined }[] = [
  { head: "Asset", get: (r) => r.name },
  { head: "Symbol", get: (r) => r.symbol },
  { head: "Class", get: (r) => r.assetClass },
  { head: "Price (USD)", get: (r) => r.priceUsd },
  { head: "Change 1h (%)", get: (r) => r.change1hPct },
  { head: "Change 24h (%)", get: (r) => r.change24hPct },
  { head: "Change 7d (%)", get: (r) => r.change7dPct },
  { head: "Market cap (USD)", get: (r) => r.marketCapUsd },
  { head: "FDV (USD)", get: (r) => r.fdvUsd },
  { head: "Volume 24h (USD)", get: (r) => r.volume24hUsd },
  { head: "Solana liquidity (USD)", get: (r) => r.solanaLiquidityUsd },
  { head: "Holders", get: (r) => r.holders },
  { head: "Score", get: (r) => r.score?.score ?? null },
  {
    head: "Level",
    get: (r) =>
      r.score
        ? `${r.score.kind === "quality" ? "Quality" : "Safety"}: ${LEVEL_WORD[r.score.kind][r.score.level]}`
        : null,
  },
  { head: "Issuer", get: (r) => r.rwa?.issuerName ?? null },
  { head: "Underlying", get: (r) => r.rwa?.underlyingName ?? null },
  { head: "Tradable", get: (r) => tradableLabel(r).text },
  {
    head: "Buyable on Solana",
    get: (r) => (r.assetClass === "meme" ? "" : BUY_STATUS_FILTER_LABEL[r.buyStatus]),
  },
  { head: "Solana mint", get: (r) => r.solanaMint },
];

/** The screener rows as CSV text. The first line is always the CoinGecko attribution. */
export function rowsToCsv(rows: readonly AssetRow[], now: Date): string {
  const lines = [csvAttribution(now), COLUMNS.map((c) => csvCell(c.head)).join(",")];
  for (const r of rows) lines.push(COLUMNS.map((c) => csvCell(c.get(r))).join(","));
  return lines.join("\r\n") + "\r\n";
}
