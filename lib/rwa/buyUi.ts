import type { AssetClass } from "@/lib/assets/types";
import { BUY_REASON, type BuyReason, type BuyStatus } from "./buyStatus";
import { formatUnits } from "./display";

/** Client-safe wording for buyability: buttons, table cells, buy sheet lines. Pure. */

/** Analyst "Buyable on Solana" column. */
export function buyStatusCell(s: BuyStatus): { text: string; tone: "good" | "warn" | "bad" | "muted" } {
  switch (s) {
    case "buyable":
      return { text: "✓", tone: "good" };
    case "restricted":
      return { text: "Restricted", tone: "warn" };
    case "no_liquidity":
      return { text: "No market", tone: "bad" };
    case "not_on_solana":
      return { text: "Not on Solana", tone: "muted" };
    default:
      return { text: "Checking…", tone: "muted" };
  }
}

export const BUY_STATUS_FILTER_LABEL: Record<BuyStatus, string> = {
  buyable: "Buyable",
  restricted: "Issuer restricted",
  no_liquidity: "No Solana market",
  not_on_solana: "Not on Solana",
  checking: "Checking",
};

export interface BuyBlock {
  /** Disabled button text. */
  label: "Issuer restricted" | "No Solana market yet";
  /** Plain-English why. */
  reason: string;
  /** Restricted only: the issuer's official site (from CoinGecko), when CoinGecko lists one. */
  accessUrl: string | null;
}

/** Why the Buy button is disabled, or null when buying is allowed (buyable, or still checking). */
export function buyBlock(r: {
  buyStatus: BuyStatus;
  buyReason: BuyReason;
  issuerSiteUrl: string | null;
}): BuyBlock | null {
  if (r.buyStatus === "restricted") {
    return { label: "Issuer restricted", reason: BUY_REASON[r.buyReason], accessUrl: r.issuerSiteUrl };
  }
  if (r.buyStatus === "no_liquidity") {
    return { label: "No Solana market yet", reason: BUY_REASON[r.buyReason], accessUrl: null };
  }
  return null;
}

const stripPreIpo = (s: string) => s.replace(/\s*\(pre-?ipo\)\s*$/i, "");

/**
 * The accurate one-liner under every tokenized asset. Never says "share" for a commodity.
 *   commodity: "A token issued by Tether that tracks gold — not physical gold itself."
 *   stock:     "A token issued by xStocks that tracks Tesla shares — not the shares themselves."
 */
export function tokenFootnote(a: {
  assetClass: AssetClass;
  issuerName: string | null;
  underlyingName: string;
}): string {
  const by = a.issuerName ? `A token issued by ${a.issuerName}` : "A token";
  const name = stripPreIpo(a.underlyingName);
  switch (a.assetClass) {
    case "commodity": {
      const thing = name.toLowerCase();
      return `${by} that tracks ${thing} — not physical ${thing} itself.`;
    }
    case "stock":
      return `${by} that tracks ${name} shares — not the shares themselves.`;
    case "etf":
      return `${by} that tracks the ${name} — not the ETF itself.`;
    case "pre_ipo":
      return `${by} that tracks ${name} before its IPO — not shares in the company itself.`;
    default:
      return `${by} that tracks ${name} — not the asset itself.`;
  }
}

/** Precious metals priced per troy ounce by CoinGecko (XAU gold, XAG silver, XPT, XPD). */
const OUNCE_METALS: Record<string, string> = {
  XAU: "gold",
  XAG: "silver",
  XPT: "platinum",
  XPD: "palladium",
};

/**
 * "≈ 0.00026 XAUT0 ≈ 0.00026 oz of gold". The second part only appears when it can be backed by
 * data: a per-ounce metal whose token price is within 10% of CoinGecko's per-ounce reference (so
 * one token ≈ one ounce), or a stock/ETF (shares tracked = tokens × UI multiplier).
 */
export function receiveLine(a: {
  tokens: number;
  symbol: string;
  assetClass: AssetClass;
  underlying: string;
  underlyingName: string;
  tokenPriceUsd: number | null;
  referencePriceUsd: number | null;
}): { tokens: string; underlying: string | null } {
  const tokens = `≈ ${formatUnits(a.tokens)} ${a.symbol}`;
  if (!(a.tokens > 0)) return { tokens, underlying: null };
  if (a.assetClass === "commodity") {
    const metal = OUNCE_METALS[a.underlying.toUpperCase()];
    const ratio = a.tokenPriceUsd && a.referencePriceUsd ? a.tokenPriceUsd / a.referencePriceUsd : null;
    if (!metal || ratio === null || ratio < 0.9 || ratio > 1.1) return { tokens, underlying: null };
    return { tokens, underlying: `≈ ${formatUnits(a.tokens * ratio)} oz of ${metal}` };
  }
  return { tokens, underlying: null };
}

/** Raw base units → what the wallet shows: Token-2022 scaled UI amount (xStocks) applied. */
export function uiAmount(raw: string | number | bigint, decimals: number, multiplier = 1): number {
  return (Number(raw) / 10 ** decimals) * (multiplier > 0 ? multiplier : 1);
}

/** Buys are blocked above this price impact (percentage points). */
export const MAX_RWA_IMPACT_PCT = 3;

export const ELIGIBILITY_LINE =
  "Issuer terms apply; some tokenized assets aren't available in every country (e.g. US persons).";
