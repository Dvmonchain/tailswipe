import { describe, expect, it } from "vitest";
import { groupCategories, heatStep, weightedChange, type RawCategory } from "./categories";
import { squarify } from "./treemap";

describe("squarify", () => {
  it("areas are proportional and fill the box", () => {
    const vals = [6, 6, 4, 3, 2, 2, 1];
    const rects = squarify(vals, 100, 100);
    const total = vals.reduce((a, b) => a + b, 0);
    rects.forEach((r, i) => expect(r.w * r.h).toBeCloseTo((vals[i]! / total) * 10_000, 6));
    for (const r of rects) {
      expect(r.x).toBeGreaterThanOrEqual(-1e-9);
      expect(r.y).toBeGreaterThanOrEqual(-1e-9);
      expect(r.x + r.w).toBeLessThanOrEqual(100 + 1e-9);
      expect(r.y + r.h).toBeLessThanOrEqual(100 + 1e-9);
    }
  });

  it("handles empty and zero input", () => {
    expect(squarify([], 100, 100)).toEqual([]);
    expect(squarify([0, 0], 100, 100).every((r) => r.w === 0)).toBe(true);
  });
});

describe("groupCategories", () => {
  const list: RawCategory[] = [
    { id: "smart-contract-platform", name: "SCP", market_cap: 1e12, market_cap_change_24h: -0.1 },
    {
      id: "tokenized-stock",
      name: "Tokenized Stock",
      market_cap: 2.6e9,
      market_cap_change_24h: 1.2,
      top_3_coins_id: ["a", "b", "c", "d"],
    },
    { id: "real-world-assets-rwa", name: "RWA", market_cap: 6.8e10, market_cap_change_24h: null },
    { id: "solana-meme-coins", name: "Solana Meme", market_cap: 1.6e9, market_cap_change_24h: 0.3 },
    { id: "tokenized-silver", name: "Silver", market_cap: null },
  ];

  it("filters by group, drops empty market caps, sorts largest first", () => {
    const t = groupCategories(list, "tokenized");
    expect(t.map((c) => c.id)).toEqual(["real-world-assets-rwa", "tokenized-stock"]);
    expect(t[1]!.tab).toBe("stock");
    expect(t[1]!.topCoins).toHaveLength(3);
    expect(t[0]!.change24hPct).toBeNull();
    expect(groupCategories(list, "memes").map((c) => c.tab)).toEqual(["meme"]);
    expect(groupCategories(list, "sectors")[0]!.id).toBe("smart-contract-platform");
  });
});

describe("weightedChange", () => {
  it("weights each coin's move by market cap", () => {
    // 100 → 110 (+10) and 300 → 297 (-3): +7 on a start of 400.
    const v = weightedChange([
      { market_cap: 110, market_cap_change_24h: 10 },
      { market_cap: 297, market_cap_change_24h: -3 },
      { market_cap: null, market_cap_change_24h: 50 },
    ]);
    expect(v).toBeCloseTo((7 / 400) * 100, 6);
    expect(weightedChange([])).toBeNull();
  });
});

describe("heatStep", () => {
  it("is symmetric with a neutral middle", () => {
    expect(heatStep(0.2)).toBe(0);
    expect(heatStep(-0.2)).toBe(0);
    expect(heatStep(1)).toBe(1);
    expect(heatStep(-3)).toBe(-2);
    expect(heatStep(9)).toBe(3);
    expect(heatStep(null)).toBe(0);
  });
});
