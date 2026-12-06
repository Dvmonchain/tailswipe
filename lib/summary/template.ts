import { formatAgeHours, formatUsdCompact } from "@/lib/format";
import type { SummaryInput } from "./types";

/**
 * Deterministic summary used when no Anthropic key is configured (and as a
 * fallback if the AI call fails). Built only from the structured data, ≤ 40
 * words, neutral, no advice, and names the biggest risk for yellow/red tokens.
 */
export function templateSummary(t: SummaryInput): string {
  const parts: string[] = [];

  const ageTxt = t.ageHours !== null ? `${formatAgeHours(t.ageHours)} old` : "of unknown age";
  const dexTxt = t.dex ? ` on ${t.dex}` : "";
  parts.push(`${t.symbol} is a Solana token${dexTxt}, pool ${ageTxt}.`);

  const stats: string[] = [];
  if (t.liquidityUsd !== null) stats.push(`${formatUsdCompact(t.liquidityUsd)} liquidity`);
  if (t.volume24hUsd !== null) stats.push(`${formatUsdCompact(t.volume24hUsd)} 24h volume`);
  if (t.change24hPct !== null) {
    const pct = Math.round(t.change24hPct);
    stats.push(pct === 0 ? "flat today" : `${pct > 0 ? "up" : "down"} ${Math.abs(pct).toLocaleString("en-US")}% today`);
  }
  if (stats.length) parts.push(capitalize(joinList(stats)) + ".");

  if (t.level === "green") {
    parts.push(
      t.topRisk
        ? `Safety checks look solid; one caveat: ${lowerFirst(t.topRisk)}.`
        : "Safety checks look solid, but long-tail tokens stay volatile.",
    );
  } else {
    const risk = t.topRisk ?? "limited data";
    parts.push(`Main risk: ${lowerFirst(risk)}.`);
  }

  return clampWords(parts.join(" "), 40);
}

function joinList(xs: string[]): string {
  if (xs.length <= 1) return xs.join("");
  return `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

export function clampWords(s: string, max: number): string {
  const words = s.split(/\s+/);
  if (words.length <= max) return s;
  return words.slice(0, max).join(" ").replace(/[,;:]$/, "") + "…";
}
