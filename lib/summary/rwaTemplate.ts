import { usdToken } from "@/lib/format";
import { clampWords } from "./template";

/**
 * Deterministic summary for tokenized stocks, ETFs, commodities and pre-IPO tokens. Same rules as
 * the meme template: ≤ 40 words, only from the data provided, neutral, no advice. It covers what
 * the token represents, who issues it, how closely it tracks, and how it trades on Solana.
 * Money stays as {{usd:N}} tokens so each reader sees their own currency.
 */
export interface RwaSummaryInput {
  symbol: string;
  underlying: string;
  underlyingName: string;
  assetClass: "stock" | "etf" | "commodity" | "pre_ipo" | "other";
  issuerName: string | null;
  issuerRecognized: boolean;
  priceUsd: number | null;
  trackingPct: number | null;
  solanaLiquidityUsd: number | null;
  via: "pool" | "rfq" | null;
  tradable: boolean | "pending" | "market_closed";
  level: "green" | "yellow" | "red";
}

const KIND: Record<RwaSummaryInput["assetClass"], string> = {
  stock: "shares of",
  etf: "the ETF",
  commodity: "",
  pre_ipo: "pre-IPO exposure to",
  other: "",
};

/** "Polymarket (Pre-IPO)" → "Polymarket"; the ticker is dropped when it only repeats the name. */
export function underlyingLabel(name: string, ticker: string): string {
  const clean = name.replace(/\s*\((pre-?ipo|tokenized)\)\s*$/i, "").trim();
  const same =
    clean.replace(/[^a-z0-9]/gi, "").toUpperCase() === ticker.replace(/[^a-z0-9]/gi, "").toUpperCase();
  return same || !ticker ? clean : `${clean} (${ticker})`;
}

export function rwaTemplateSummary(t: RwaSummaryInput): string {
  const kind = KIND[t.assetClass];
  const what = `${t.symbol} is a Solana token tracking ${kind ? `${kind} ` : ""}${underlyingLabel(t.underlyingName, t.underlying)}`;
  const who = t.issuerName
    ? `, issued by ${t.issuerName}${t.issuerRecognized ? "" : ", an issuer CoinGecko doesn't list"}.`
    : ".";

  let tracking = "";
  if (t.trackingPct !== null) {
    const p = Math.abs(t.trackingPct);
    const dir = t.trackingPct >= 0 ? "above" : "below";
    tracking =
      p < 0.5
        ? "Its price is in line with the average across tokenized versions."
        : `Its price is ${p.toFixed(1)}% ${dir} the average across tokenized versions.`;
  }

  let trading: string;
  if (t.tradable === "market_closed") trading = "Buys open during US market hours.";
  else if (t.tradable === false) trading = "Jupiter found no buy route right now.";
  else if (t.via === "rfq") trading = "Jupiter fills orders through market makers.";
  else if (t.solanaLiquidityUsd !== null && t.solanaLiquidityUsd > 0)
    trading = `It has ${usdToken(t.solanaLiquidityUsd)} of Solana liquidity.`;
  else trading = "";

  return clampWords([what + who, tracking, trading].filter(Boolean).join(" "), 40);
}
