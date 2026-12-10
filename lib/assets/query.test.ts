import { describe, expect, it } from "vitest";
import { facetCounts, queryRows, type RowQuery } from "./query";
import { ScreenerQuerySchema, toRowQuery } from "./screenerQuery";
import type { AssetRow } from "./types";

const row = (
  id: string,
  o: Partial<AssetRow> = {},
  level: "green" | "yellow" | "red" = "green",
): AssetRow => ({
  id,
  assetClass: "stock",
  name: id.toUpperCase(),
  symbol: id.toUpperCase(),
  imageUrl: null,
  solanaMint: `${id}Mint`,
  decimals: null,
  priceUsd: 1,
  change1hPct: 0,
  change24hPct: 0,
  change7dPct: 0,
  marketCapUsd: 1,
  fdvUsd: null,
  volume24hUsd: 0,
  solanaLiquidityUsd: 0,
  holders: null,
  sparkline7d: null,
  score: { kind: "quality", version: "q1", score: 80, level, flags: [], reasons: [] },
  tradable: true,
  via: "pool",
  buyStatus: "buyable",
  buyReason: "ok",
  payWith: ["USDC", "SOL"],
  uiMultiplier: 1,
  transferFeeBps: 0,
  issuerSiteUrl: null,
  solanaSince: null,
  rwa: null,
  ...o,
});

const base: RowQuery = { sort: "volume", dir: "desc", offset: 0, limit: 50, showRisky: true };

describe("screener query", () => {
  it("hides red unless showRisky, and counts what it hid", () => {
    const rows = [row("a"), row("b", {}, "red")];
    expect(queryRows(rows, { ...base, showRisky: false })).toMatchObject({ total: 1, hiddenRisky: 1 });
    expect(queryRows(rows, base)).toMatchObject({ total: 2, hiddenRisky: 0 });
  });

  it("filters by level, issuer, min liquidity, min volume and search", () => {
    const rows = [
      row("nvdax", { volume24hUsd: 100, solanaLiquidityUsd: 5_000 }),
      row("tslax", { volume24hUsd: 5, solanaLiquidityUsd: 50_000 }, "yellow"),
      row("bonk", { assetClass: "meme", volume24hUsd: 1_000, solanaLiquidityUsd: 1_000_000 }),
    ];
    expect(queryRows(rows, { ...base, level: "yellow" }).rows.map((r) => r.id)).toEqual(["tslax"]);
    expect(queryRows(rows, { ...base, minLiquidity: 10_000 }).rows.map((r) => r.id)).toEqual([
      "bonk",
      "tslax",
    ]);
    expect(queryRows(rows, { ...base, minVolume: 50 }).rows.map((r) => r.id)).toEqual(["bonk", "nvdax"]);
    expect(queryRows(rows, { ...base, search: "tsl" }).rows.map((r) => r.id)).toEqual(["tslax"]);
  });

  it("sorts both ways and keeps unknown values last", () => {
    const rows = [
      row("a", { change24hPct: 5 }),
      row("b", { change24hPct: null }),
      row("c", { change24hPct: -3 }),
    ];
    expect(queryRows(rows, { ...base, sort: "change24h", dir: "desc" }).rows.map((r) => r.id)).toEqual([
      "a",
      "c",
      "b",
    ]);
    expect(queryRows(rows, { ...base, sort: "change24h", dir: "asc" }).rows.map((r) => r.id)).toEqual([
      "c",
      "a",
      "b",
    ]);
    expect(queryRows(rows, { ...base, sort: "name", dir: "asc" }).rows.map((r) => r.id)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("pages with offset and limit, reporting the full total", () => {
    const rows = Array.from({ length: 7 }, (_, i) => row(`r${i}`, { volume24hUsd: 7 - i }));
    const p2 = queryRows(rows, { ...base, offset: 3, limit: 3 });
    expect(p2.total).toBe(7);
    expect(p2.rows.map((r) => r.id)).toEqual(["r3", "r4", "r5"]);
  });

  const gateRows = () => [
    row("ok"),
    row("viewonly", { solanaMint: null, tradable: false, buyStatus: "not_on_solana" }),
    row("closed", { tradable: "market_closed", buyStatus: "buyable", buyReason: "market_closed" }),
    row("pendingThin", { tradable: "pending", buyStatus: "checking", solanaLiquidityUsd: 100 }),
    row("pendingDeep", { tradable: "pending", buyStatus: "checking", solanaLiquidityUsd: 20_000 }),
    row("noroute", { tradable: false, buyStatus: "no_liquidity", buyReason: "no_route" }),
    row("kyc", { tradable: false, buyStatus: "restricted", buyReason: "account_frozen" }),
  ];

  it("the default swipe feed keeps only buyable (or deep-enough, still-checking) Solana tokens", () => {
    expect(
      queryRows(gateRows(), { ...base, feed: "buyable", sort: "name", dir: "asc" }).rows.map((r) => r.id),
    ).toEqual(["closed", "ok", "pendingDeep"]);
  });

  it("the view-only feed shows every Solana token, buyable first", () => {
    expect(
      queryRows(gateRows(), { ...base, feed: "viewOnly", sort: "name", dir: "asc" }).rows.map((r) => r.id),
    ).toEqual(["closed", "ok", "pendingDeep", "pendingThin", "kyc", "noroute"]);
  });

  it("solanaOnly only drops tokens with no Solana mint; buyStatus filters one status", () => {
    expect(queryRows(gateRows(), { ...base, solanaOnly: true }).total).toBe(6);
    expect(queryRows(gateRows(), { ...base, buyStatus: "restricted" }).rows.map((r) => r.id)).toEqual([
      "kyc",
    ]);
  });
});

describe("facet counts (Analyst menu numbers)", () => {
  const rows = [
    row("a", { volume24hUsd: 2_000_000, solanaLiquidityUsd: 2_000_000 }),
    row("b", { volume24hUsd: 50_000, solanaLiquidityUsd: 20_000, buyStatus: "not_on_solana" }, "yellow"),
    row("c", { volume24hUsd: 500, solanaLiquidityUsd: 0 }, "red"),
  ];

  it("each option's count equals what picking it would return", () => {
    const q: RowQuery = { ...base, showRisky: false, minLiquidity: 10_000 };
    const f = facetCounts(rows, q);
    expect(f.minLiquidity).toEqual({ "0": 2, "10000": 2, "100000": 1, "1000000": 1 });
    expect(f.minVolume["1000000"]).toBe(queryRows(rows, { ...q, minVolume: 1_000_000 }).total);
    expect(f.buyStatus.not_on_solana).toBe(queryRows(rows, { ...q, buyStatus: "not_on_solana" }).total);
    expect(f.level).toEqual({ any: 2, green: 1, yellow: 1, red: 0 });
  });

  it("a menu's own filter never shrinks its own counts", () => {
    const f = facetCounts(rows, { ...base, minVolume: 1_000_000 });
    expect(f.minVolume["0"]).toBe(3);
    expect(f.level.any).toBe(1);
  });
});

describe("newest on Solana", () => {
  it("sorts by arrival date, newest first, unknown dates last", () => {
    const rows = [
      row("old", { solanaSince: "2025-01-01T00:00:00Z" }),
      row("none"),
      row("new", { solanaSince: "2026-12-01T00:00:00Z" }),
    ];
    expect(queryRows(rows, { ...base, sort: "newest" }).rows.map((r) => r.id)).toEqual([
      "new",
      "old",
      "none",
    ]);
  });
});

describe("Analyst scope: Solana-buyable only by default", () => {
  const rows = [
    row("ok"),
    row("closed", { buyReason: "market_closed" }),
    row("checking_deep", { buyStatus: "checking", solanaLiquidityUsd: 50_000 }),
    row("checking_thin", { buyStatus: "checking", solanaLiquidityUsd: 500 }),
    row("restricted", { buyStatus: "restricted", buyReason: "sim_failed" }),
    row("dry", { buyStatus: "no_liquidity" }),
    row("offchain", { buyStatus: "not_on_solana", solanaMint: null }),
  ];
  const ids = (params: Record<string, string>) =>
    queryRows(rows, toRowQuery(ScreenerQuerySchema.parse({ showRisky: "true", ...params })).rq)
      .rows.map((r) => r.id)
      .sort();

  it("with no scope param, keeps only buyable rows (and deep-liquidity ones still being checked)", () => {
    expect(ids({})).toEqual(["checking_deep", "closed", "ok"]);
  });

  it("never returns a row that isn't on Solana unless an internal tool asks for scope=all", () => {
    expect(ids({ scope: "solana" })).not.toContain("offchain");
    expect(ids({ scope: "all" })).toContain("offchain");
  });
});
