import { describe, expect, it } from "vitest";
import { rwaTemplateSummary, type RwaSummaryInput } from "./rwaTemplate";

const base: RwaSummaryInput = {
  symbol: "NVDAX",
  underlying: "NVDA",
  underlyingName: "Nvidia",
  assetClass: "stock",
  issuerName: "xStocks",
  issuerRecognized: true,
  priceUsd: 133.4,
  trackingPct: 0.15,
  solanaLiquidityUsd: 2_400_000,
  via: "pool",
  tradable: true,
  level: "green",
};

const words = (s: string) => s.trim().split(/\s+/).length;

describe("RWA summary template", () => {
  it("says what it tracks, who issues it, tracking and liquidity, in ≤ 40 words", () => {
    const s = rwaTemplateSummary(base);
    expect(s).toBe(
      "NVDAX is a Solana token tracking shares of Nvidia (NVDA), issued by xStocks. Its price is in line with the average across tokenized versions. It has {{usd:2400000}} of Solana liquidity.",
    );
    expect(words(s)).toBeLessThanOrEqual(40);
  });

  it("names a tracking gap with direction and never claims the real stock price", () => {
    const s = rwaTemplateSummary({ ...base, trackingPct: -4.12 });
    expect(s).toContain("4.1% below the average across tokenized versions");
    expect(s).not.toMatch(/underlying|stock price|real price/i);
  });

  it("explains market-maker routing, market hours and missing routes", () => {
    expect(rwaTemplateSummary({ ...base, via: "rfq" })).toContain(
      "Jupiter fills orders through market makers.",
    );
    expect(rwaTemplateSummary({ ...base, tradable: "market_closed" })).toContain(
      "Buys open during US market hours.",
    );
    expect(rwaTemplateSummary({ ...base, tradable: false })).toContain(
      "Jupiter found no buy route right now.",
    );
  });

  it("flags an issuer CoinGecko doesn't list, and words ETFs, commodities and pre-IPO naturally", () => {
    expect(rwaTemplateSummary({ ...base, issuerRecognized: false })).toContain(
      "an issuer CoinGecko doesn't list",
    );
    expect(
      rwaTemplateSummary({ ...base, assetClass: "etf", underlyingName: "SPDR S&P 500", underlying: "SPY" }),
    ).toContain("tracking the ETF SPDR S&P 500 (SPY)");
    expect(
      rwaTemplateSummary({ ...base, assetClass: "commodity", underlyingName: "Gold", underlying: "XAU" }),
    ).toContain("tracking Gold (XAU)");
    expect(
      rwaTemplateSummary({ ...base, assetClass: "pre_ipo", underlyingName: "OpenAI", underlying: "OPENAI" }),
    ).toContain("pre-IPO exposure to OpenAI,");
    expect(
      rwaTemplateSummary({
        ...base,
        assetClass: "pre_ipo",
        underlyingName: "Polymarket (Pre-IPO)",
        underlying: "POLYMARKET",
      }),
    ).toContain("pre-IPO exposure to Polymarket,");
  });

  it("gives no advice", () => {
    const s = rwaTemplateSummary(base);
    expect(s).not.toMatch(/\b(buy now|should|recommend|good investment|you will)\b/i);
  });
});
