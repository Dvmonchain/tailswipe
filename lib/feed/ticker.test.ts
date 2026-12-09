import { describe, expect, it } from "vitest";
import { mixTicker, tickerItems, tickerSources } from "./ticker";
import type { FeedCard } from "./types";

const card = (o: Partial<FeedCard> & { level?: "green" | "yellow" | "red" }): FeedCard =>
  ({
    mint: o.mint ?? Math.random().toString(36),
    symbol: o.symbol ?? "X",
    change24hPct: o.change24hPct ?? 0,
    rwa: o.rwa,
    safety: {
      level: o.level ?? "green",
      score: 80,
      reasons: [],
      flags: [],
      version: "t",
      confidence: "high",
    },
  }) as unknown as FeedCard;
const rwa = { assetId: "tesla-xstock" } as FeedCard["rwa"];

describe("live ticker", () => {
  it("never shows red tokens, even with risky tokens on", () => {
    const cards = [
      card({ symbol: "A", level: "red" }),
      card({ symbol: "B" }),
      card({ symbol: "C", level: "red", rwa }),
    ];
    expect(tickerItems(cards, true).map((c) => c.symbol)).toEqual(["B"]);
  });
  it("hides memes down more than 40% unless risky tokens are shown", () => {
    const cards = [card({ symbol: "CRASH", change24hPct: -61 }), card({ symbol: "OK", change24hPct: -39.9 })];
    expect(tickerItems(cards, false).map((c) => c.symbol)).toEqual(["OK"]);
    expect(tickerItems(cards, true).map((c) => c.symbol)).toEqual(["CRASH", "OK"]);
  });
  it("keeps real-world assets (green and yellow) in feed order", () => {
    const cards = [
      card({ symbol: "TSLAX", rwa, change24hPct: -50 }),
      card({ symbol: "SPYX", rwa, level: "yellow", change24hPct: 2 }),
    ];
    expect(tickerItems(cards, false).map((c) => c.symbol)).toEqual(["TSLAX", "SPYX"]);
  });
  it("All mixes real-world assets and memes; class tabs load only their class", () => {
    const mixed = mixTicker(
      [card({ symbol: "TSLAX", rwa }), card({ symbol: "NVDAX", rwa })],
      [card({ symbol: "BONK" })],
    );
    expect(mixed.map((c) => c.symbol)).toEqual(["TSLAX", "BONK", "NVDAX"]);
    expect(tickerSources("etf")).toEqual({ meme: false, rwaClass: "etf" });
    expect(tickerSources("meme")).toEqual({ meme: true, rwaClass: null });
    expect(tickerSources("all")).toEqual({ meme: true, rwaClass: "stock" });
  });
});
