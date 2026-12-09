import { describe, expect, it } from "vitest";
import type { UniverseAsset } from "./resolver";
import { scoreUniverseAsset, toAssetRow } from "./rows";
import type { RouteInfo } from "./tradable";

const R = { payWith: ["USDC" as const], uiMultiplier: 1, transferFeeBps: 0, decimals: null };
const POOL: RouteInfo = { ...R, tradable: true, via: "pool", buyStatus: "buyable", buyReason: "ok" };
const RFQ: RouteInfo = { ...R, tradable: true, via: "rfq", buyStatus: "buyable", buyReason: "ok" };
const NONE: RouteInfo = {
  ...R,
  tradable: false,
  via: null,
  buyStatus: "no_liquidity",
  buyReason: "no_route",
};
const PENDING: RouteInfo = {
  ...R,
  tradable: "pending",
  via: null,
  buyStatus: "checking",
  buyReason: "checking",
};
const CLOSED: RouteInfo = {
  ...R,
  tradable: "market_closed",
  via: "rfq",
  buyStatus: "buyable",
  buyReason: "market_closed",
};

const asset = (over: Partial<UniverseAsset> = {}): UniverseAsset => ({
  id: "nvidia-xstock",
  name: "NVIDIA xStock",
  symbol: "NVDAX",
  imageUrl: null,
  assetClass: "stock",
  rwaId: "nvidia",
  underlying: "NVDA",
  underlyingName: "Nvidia",
  issuerId: "xstocks-ecosystem",
  issuerName: "xStocks",
  issuerRecognized: true,
  solanaMint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
  ref: { priceUsd: 133.2, marketCapUsd: 1e9, volume24hUsd: 5e7 },
  market: {
    priceUsd: 133.3,
    marketCapUsd: 5e7,
    fdvUsd: 5e7,
    volume24hUsd: 2e6,
    change1hPct: 0.1,
    change24hPct: 1.2,
    change7dPct: -2,
    sparkline7d: [130, 131, 133],
  },
  sol: { priceUsd: 133.4, liquidityUsd: 2_400_000, volume24hUsd: 850_000 },
  holders: 20_000,
  mintAuthority: true,
  freezeAuthority: true,
  venueCount: 40,
  ...over,
});

describe("RWA rows", () => {
  it("normalises a Solana token into a screener row with a Quality score", () => {
    const r = toAssetRow(asset(), POOL);
    expect(r).toMatchObject({
      id: "nvidia-xstock",
      assetClass: "stock",
      solanaMint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
      priceUsd: 133.4,
      solanaLiquidityUsd: 2_400_000,
      tradable: true,
    });
    expect(r.score?.kind).toBe("quality");
    expect(r.score?.level).toBe("green");
    expect(r.score?.reasons.length).toBeLessThanOrEqual(3);
    expect(r.rwa).toMatchObject({ underlying: "NVDA", issuerName: "xStocks", referencePriceUsd: 133.2 });
    expect(r.rwa?.trackingPct).toBeCloseTo(0.1502, 3);
  });

  it("an asset that isn't on Solana is view-only: no score, never tradable", () => {
    const r = toAssetRow(asset({ id: "rwa:ibm", solanaMint: null, sol: null }), NONE);
    expect(r.score).toBeNull();
    expect(r.tradable).toBe(false);
    expect(r.solanaMint).toBeNull();
  });

  it("routed through Jupiter market makers (RFQ): pool size and volume don't count against it", () => {
    // Real Ondo case: a ~$2K pool with a stale price, but JupiterZ fills orders at fair prices.
    const ondo = asset({
      issuerName: "Ondo Finance",
      market: { ...asset().market, priceUsd: 133.1 },
      sol: { priceUsd: 125.86, liquidityUsd: 1_600, volume24hUsd: 40 },
    });
    const q = scoreUniverseAsset(ondo, RFQ)!;
    expect(q.flags).toEqual([]);
    expect(q.factors.find((f) => f.key === "liquidity")?.score).toBeNull();
    expect(q.factors.find((f) => f.key === "volume")?.score).toBeNull();
    expect(q.reasons).toContain("Bought through Jupiter's market makers (RFQ), not public pools");
    expect(q.reasons.join(" ")).not.toMatch(
      /Thin Solana liquidity|Low trading activity|Solana liquidity under/,
    );
    expect(q.level).toBe("green");
  });

  it("a pool under $10K uses CoinGecko's all-venue price, not the stale pool price", () => {
    const stale = asset({
      market: { ...asset().market, priceUsd: 133.1 },
      sol: { priceUsd: 125.86, liquidityUsd: 1_600, volume24hUsd: 40 },
    });
    expect(toAssetRow(stale, POOL).priceUsd).toBe(133.1);
    expect(scoreUniverseAsset(stale, POOL)!.flags).not.toContain("TRACKING_DEVIATION");
    // A deep pool's own price is used.
    expect(toAssetRow(asset(), POOL).priceUsd).toBe(133.4);
  });

  it("a small public pool without market makers is still judged on its pool", () => {
    const q = scoreUniverseAsset(
      asset({ sol: { priceUsd: 133.4, liquidityUsd: 2_000, volume24hUsd: 50 } }),
      POOL,
    )!;
    expect(q.factors.find((f) => f.key === "liquidity")?.score).toBeLessThan(30);
    expect(q.reasons.join(" ")).toMatch(/Thin Solana liquidity/);
  });

  it("no pool and no Jupiter route: hard red", () => {
    const q = scoreUniverseAsset(asset({ sol: { priceUsd: null, liquidityUsd: 0, volume24hUsd: 0 } }), NONE)!;
    expect(q.flags).toContain("NO_SOLANA_LIQUIDITY");
    expect(q.level).toBe("red");
  });

  it("no pool while the route check is pending: not flagged yet", () => {
    const q = scoreUniverseAsset(
      asset({ sol: { priceUsd: null, liquidityUsd: 0, volume24hUsd: 0 } }),
      PENDING,
    )!;
    expect(q.flags).not.toContain("NO_SOLANA_LIQUIDITY");
  });

  it("market hours only: not a hard red, and the card says buys open during US hours", () => {
    const q = scoreUniverseAsset(
      asset({ sol: { priceUsd: null, liquidityUsd: 0, volume24hUsd: 0 } }),
      CLOSED,
    )!;
    expect(q.flags).not.toContain("NO_SOLANA_LIQUIDITY");
    expect(q.reasons).toContain("Buys open during US market hours only (Jupiter)");
    expect(toAssetRow(asset(), CLOSED).tradable).toBe("market_closed");
  });

  it("falls back to the all-venue price when there's no Solana price", () => {
    const r = toAssetRow(asset({ sol: null }), PENDING);
    expect(r.priceUsd).toBe(133.3);
  });

  it("uses the mint's own decimals when CoinGecko has none", () => {
    expect(toAssetRow(asset({ decimals: null }), { ...POOL, decimals: 6 }).decimals).toBe(6);
    expect(toAssetRow(asset({ decimals: 8 }), { ...POOL, decimals: 6 }).decimals).toBe(8);
  });
});
