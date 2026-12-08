import type { AssetClass } from "@/lib/assets/types";
import { CLOSED_NOTE, marketStatus } from "./marketHours";

export const CLASS_LABEL: Record<AssetClass, string> = {
  meme: "Meme",
  stock: "Stock",
  etf: "ETF",
  commodity: "Commodity",
  pre_ipo: "Pre-IPO",
  other: "Other",
};

/** "2h 05m" / "45m" / "1d 3h". */
export function untilText(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60_000));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${String(m % 60).padStart(2, "0")}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

export interface MarketLine {
  open: boolean;
  text: string;
  /** Extra line when closed. */
  note: string | null;
}

/**
 * Market-hours line on stock and ETF cards (commodities and pre-IPO tokens have no US session).
 * The "trades 24/7" note only shows where the token really trades off-hours (public pools);
 * market-maker tokens Jupiter only fills in session say when buys reopen instead.
 */
export function marketLine(
  assetClass: AssetClass,
  tradable: boolean | "pending" | "market_closed",
  now: number,
): MarketLine | null {
  if (assetClass !== "stock" && assetClass !== "etf") return null;
  const s = marketStatus(now);
  const until = untilText(s.nextChange - now);
  if (s.open)
    return {
      open: true,
      text: `US market open · closes in ${until}${s.earlyClose ? " (early close)" : ""}`,
      note: null,
    };
  if (tradable === "market_closed")
    return {
      open: false,
      text: `US market closed · opens in ${until}`,
      note: "Buys open when the US market opens.",
    };
  return { open: false, text: `US market closed · opens in ${until}`, note: CLOSED_NOTE };
}

/** "0.0075" / "1.25" / "1,520": enough digits to be meaningful for fractional amounts. */
export function formatUnits(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n >= 1000) return Math.round(n).toLocaleString("en-US");
  if (n >= 1) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return n.toPrecision(2).replace(/0+$/, "");
}

/** Tracking vs. the average across tokenized versions, e.g. "+0.2%". */
export function trackingText(pct: number | null): string {
  if (pct === null) return "?";
  if (Math.abs(pct) < 0.05) return "0.0%";
  return `${pct > 0 ? "+" : "−"}${Math.abs(pct).toFixed(1)}%`;
}
