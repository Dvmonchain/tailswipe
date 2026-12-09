import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/rwa/resolver", () => ({ readUniverse: vi.fn() }));
const { fearGreedLabel, sumTokenized } = await import("./overview");

describe("market strip helpers", () => {
  it("labels fear & greed from CoinGecko's sentiment, else from the value", () => {
    expect(fearGreedLabel(12, "extreme_fear")).toBe("Extreme fear");
    expect(fearGreedLabel(50, null)).toBe("Neutral");
    expect(fearGreedLabel(80)).toBe("Extreme greed");
  });

  it("counts each underlying once when summing tokenized market cap and volume", () => {
    const a = (rwaId: string, assetClass: string, mc: number, v: number) => ({
      rwaId,
      assetClass,
      ref: { marketCapUsd: mc, volume24hUsd: v },
    });
    const assets = [
      a("nvidia", "stock", 100, 10),
      a("nvidia", "stock", 100, 10),
      a("gold", "commodity", 50, 5),
    ];
    expect(sumTokenized(assets, "stock")).toEqual({ marketCapUsd: 100, volume24hUsd: 10, assets: 1 });
    expect(sumTokenized(assets)).toEqual({ marketCapUsd: 150, volume24hUsd: 15, assets: 2 });
  });
});
