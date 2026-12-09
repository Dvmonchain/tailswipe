import { formatAgeHours, formatCountCompact, usdToken } from "@/lib/format";
import type { SummaryInput } from "./types";

/**
 * Deterministic card summary. This is the main summary path (AI is optional,
 * see D25): built only from the structured data, ≤ 40 words, neutral, no
 * advice, and for yellow/red tokens it names the biggest risk once, in plain
 * English, saying why it matters. Money stays as {{usd:N}} tokens so each user
 * sees their own currency.
 */
export function templateSummary(t: SummaryInput): string {
  const parts = [intro(t), activity(t), verdict(t)].filter(Boolean);
  return clampWords(parts.join(" "), 40);
}

/** "BLEP launched 23 hours ago on PumpSwap." */
function intro(t: SummaryInput): string {
  const where = t.dex ? ` on ${t.dex}` : " on Solana";
  if (t.ageHours === null) return `${t.symbol} trades${where}; its launch date is unknown.`;
  if (t.ageHours < 72) return `${t.symbol} launched ${formatAgeHours(t.ageHours)} ago${where}.`;
  return `${t.symbol} has traded${where} for ${formatAgeHours(t.ageHours)}.`;
}

/** Trading activity relative to pool size, then today's move and holder count. */
function activity(t: SummaryInput): string {
  const out: string[] = [];
  const { liquidityUsd: liq, volume24hUsd: vol } = t;
  if (vol !== null && liq !== null && liq > 0) {
    const turnover = vol / liq;
    const pace =
      turnover >= 20
        ? "Very heavy trading"
        : turnover >= 3
          ? "Busy trading"
          : turnover < 0.3
            ? "Quiet trading"
            : "Steady trading";
    out.push(`${pace}: ${usdToken(vol)} in 24h against ${usdToken(liq)} of liquidity.`);
  } else if (liq !== null) {
    out.push(`${capitalize(usdToken(liq))} of liquidity.`);
  } else if (vol !== null) {
    out.push(`${capitalize(usdToken(vol))} traded in 24h.`);
  }
  const bits: string[] = [];
  if (t.change24hPct !== null) {
    const pct = Math.round(t.change24hPct);
    bits.push(
      pct === 0
        ? "Price flat today"
        : `Price ${pct > 0 ? "up" : "down"} ${Math.abs(pct).toLocaleString("en-US")}% today`,
    );
  }
  if (t.holders !== null && t.holders > 0)
    bits.push(`${bits.length ? "" : "It has "}${formatCountCompact(t.holders)} holders`);
  if (bits.length) out.push(bits.join(", ") + ".");
  return out.join(" ");
}

/**
 * Plain-English explanations of the safety reasons most likely to be the top
 * risk. Order matters: first match wins. Exported for tests.
 */
export const RISK_EXPLAINERS: [RegExp, string][] = [
  [/honeypot/i, "it's flagged as a honeypot, so you may not be able to sell"],
  [/freeze authority active/i, "the creator can freeze holders' tokens"],
  [/mint authority active/i, "the creator can still print more supply"],
  [/too thin to trade/i, "liquidity is so thin that trades move the price a lot"],
  [/liquidity .* thin/i, "thin liquidity, so prices swing hard and selling can be costly"],
  [/liquidity unknown/i, "liquidity couldn't be measured"],
  [/old — very new/i, "it's very new, with almost no track record"],
  [/top 10 wallets hold/i, "a few wallets own a big share and could dump"],
  [/extreme swings/i, "wild price swings"],
  [/lopsided trading/i, "lopsided buying versus selling"],
  [/very quiet/i, "very little trading, so it may be hard to sell"],
  [/developer wallet holds/i, "the developer still holds a large share"],
  [/geckoterminal score .* weak/i, "a weak GeckoTerminal trust score"],
  [/couldn't verify mint or freeze/i, "mint and freeze permissions couldn't be verified"],
  [/limited market data/i, "too little data to judge it well"],
];

export function explainRisk(reason: string): string {
  for (const [re, text] of RISK_EXPLAINERS) if (re.test(reason)) return text;
  return lowerFirst(reason);
}

function verdict(t: SummaryInput): string {
  if (t.level === "green") {
    return t.topRisk
      ? `Passes our safety checks; one thing to watch: ${explainRisk(t.topRisk)}.`
      : "Passes our safety checks, but new tokens stay volatile.";
  }
  const risk = t.topRisk ? explainRisk(t.topRisk) : "too little data to judge it well";
  return `${t.level === "red" ? "High risk" : "Main risk"}: ${risk}.`;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

export function clampWords(s: string, max: number): string {
  const words = s.split(/\s+/);
  if (words.length <= max) return s;
  return (
    words
      .slice(0, max)
      .join(" ")
      .replace(/[,;:]$/, "") + "…"
  );
}
