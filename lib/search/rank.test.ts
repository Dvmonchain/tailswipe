import { describe, expect, it } from "vitest";
import { classifyQuery, groupResults, matchScore } from "./rank";
import type { SearchItem } from "./types";

describe("classifyQuery", () => {
  it("spots Ethereum-style addresses", () => {
    expect(classifyQuery("0xdAC17F958D2ee523a2206206994597C13D831ec7")).toBe("evm");
  });
  it("accepts Solana addresses", () => {
    expect(classifyQuery("DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263")).toBe("solana");
  });
  it("flags strings that look like an address but are not base58", () => {
    expect(classifyQuery("DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB26O0l")).toBe("invalid");
    expect(classifyQuery("0OIl0OIl0OIl0OIl0OIl0OIl0OIl0OIl")).toBe("invalid");
  });
  it("treats names as text", () => {
    expect(classifyQuery("Tesla")).toBe("text");
    expect(classifyQuery("S&P 500")).toBe("text");
    expect(classifyQuery("0x")).toBe("text");
  });
});

describe("matchScore", () => {
  const spy = {
    symbol: "SPY",
    name: "State Street SPDR S&P 500 ETF Trust",
    underlying: "SPY",
    underlyingName: "SPDR S&P 500 ETF Trust",
    issuerName: "Backpack Securities",
  };
  it("ranks tickers, underlyings, names and issuers", () => {
    expect(matchScore("spy", spy)).toBe(100);
    expect(matchScore("S&P 500", spy)).toBe(50);
    expect(matchScore("state", spy)).toBe(65);
    expect(matchScore("backpack", spy)).toBe(15);
    expect(matchScore("tesla", spy)).toBe(0);
    expect(matchScore("tsla", { symbol: "TSLAX", name: "Tesla", underlying: "TSLA" })).toBe(95);
    expect(matchScore("gold", { symbol: "PAXG", name: "PAX Gold", underlyingName: "Gold" })).toBe(90);
  });
  it("ignores case and accents", () => {
    expect(matchScore("sao paulo", { symbol: "SBSP", name: "Companhia de São Paulo" })).toBe(50);
  });
});

const item = (over: Partial<SearchItem>): SearchItem => ({
  mint: "m",
  href: "/",
  assetClass: "meme",
  symbol: "X",
  name: "X",
  fullName: null,
  issuerName: null,
  imageUrl: null,
  priceUsd: null,
  change24hPct: null,
  liquidityUsd: null,
  score: null,
  match: 50,
  ...over,
});

describe("groupResults", () => {
  it("groups by class, best group first, dedupes by mint and caps each group", () => {
    const g = groupResults(
      [
        item({ mint: "a", assetClass: "meme", match: 30 }),
        item({ mint: "b", assetClass: "stock", match: 100 }),
        item({ mint: "b", assetClass: "stock", match: 100 }),
        item({ mint: "c", assetClass: "stock", match: 70, liquidityUsd: 5 }),
        item({ mint: "d", assetClass: "stock", match: 70, liquidityUsd: 9 }),
        item({ mint: "e", assetClass: "etf", match: 0 }),
      ],
      2,
    );
    expect(g.map((x) => x.assetClass)).toEqual(["stock", "meme"]);
    expect(g[0].label).toBe("Stocks");
    expect(g[0].items.map((i) => i.mint)).toEqual(["b", "d"]);
    expect(g[1].label).toBe("Memes & Long Tail");
  });
});

describe("pickExamples", () => {
  it("only offers examples that exist on Solana and are buyable, address last", async () => {
    const { pickExamples } = await import("./examples");
    const row = (o: object) =>
      ({ solanaMint: "m", buyStatus: "buyable", rwa: null, symbol: "X", ...o }) as never;
    expect(
      pickExamples([
        row({ assetClass: "stock", rwa: { underlying: "TSLA" } }),
        row({ assetClass: "commodity", rwa: { underlying: "XAU" }, buyStatus: "no_liquidity" }),
        row({ assetClass: "etf", rwa: { underlying: "SPY" }, solanaMint: null }),
        row({ assetClass: "meme", symbol: "BONK" }),
      ]),
    ).toEqual(["Tesla", "BONK", "paste an address"]);
  });
});

describe("group order", () => {
  it("puts real assets that match exactly ahead of a same-name meme, strongest group first", () => {
    const g = groupResults(
      [
        item({ mint: "m1", assetClass: "meme", match: 100 }),
        item({ mint: "e1", assetClass: "etf", match: 90 }),
        item({ mint: "e2", assetClass: "etf", match: 50 }),
        item({ mint: "c1", assetClass: "commodity", match: 90 }),
        item({ mint: "c2", assetClass: "commodity", match: 90 }),
      ],
      5,
    );
    expect(g.map((x) => x.assetClass)).toEqual(["commodity", "etf", "meme"]);
  });
  it("keeps memes first when no real asset matches exactly", () => {
    const g = groupResults(
      [
        item({ mint: "m1", assetClass: "meme", match: 100 }),
        item({ mint: "s1", assetClass: "stock", match: 65 }),
      ],
      5,
    );
    expect(g.map((x) => x.assetClass)).toEqual(["meme", "stock"]);
  });
});
