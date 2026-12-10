import { describe, expect, it } from "vitest";
import sample from "@/docs/samples/tokens_multi_top_pools_etf.json";
import type { AssetRow } from "@/lib/assets/types";
import { arrivalText, earliestPoolDates, formatListedSince, newestOrder } from "./listedSince";

describe("on Solana since (oldest pool date)", () => {
  it("reads each token's oldest top-pool date from a real CoinGecko response", () => {
    const m = earliestPoolDates(sample as Parameters<typeof earliestPoolDates>[0]);
    const bySymbol = new Map(
      sample.data.map((t) => [t.attributes.symbol, m.get(t.attributes.address) ?? null]),
    );
    expect(bySymbol.get("SPYx")).toBe("2026-02-11T11:14:22.000Z");
    expect(bySymbol.get("QQQx")).toBe("2026-05-01T00:03:44.000Z");
    // Market-maker token with no pool: no date (never guessed).
    expect(bySymbol.get("FXIon")).toBeNull();
  });

  it("takes the oldest of several pools and ignores undated ones", () => {
    const m = earliestPoolDates({
      data: [
        {
          attributes: { address: "MintA" },
          relationships: { top_pools: { data: [{ id: "p1" }, { id: "p2" }, { id: "p3" }] } },
        },
      ],
      included: [
        { id: "p1", type: "pool", attributes: { pool_created_at: "2026-06-01T00:00:00Z" } },
        { id: "p2", type: "pool", attributes: { pool_created_at: "2026-03-01T00:00:00Z" } },
        { id: "p3", type: "pool", attributes: { pool_created_at: null } },
      ],
    });
    expect(m.get("MintA")).toBe("2026-03-01T00:00:00.000Z");
  });

  it("formats month and year, or nothing", () => {
    expect(formatListedSince("2026-02-11T11:14:22Z")).toBe("Feb 2026");
    expect(formatListedSince(null)).toBeNull();
    expect(formatListedSince("not a date")).toBeNull();
  });
});

describe("Newest feed order", () => {
  const r = (id: string, solanaSince: string | null) => ({ id, solanaSince }) as unknown as AssetRow;
  it("dated arrivals first (newest first), then recently listed on CoinGecko, then the rest in order", () => {
    const rows = [
      r("vol1", null),
      r("old", "2025-05-01T00:00:00Z"),
      r("listed", null),
      r("vol2", null),
      r("new", "2026-12-01T00:00:00Z"),
    ];
    const order = newestOrder(rows, new Map([["listed", 1_765_000_000]])).map((x) => x.id);
    expect(order).toEqual(["new", "old", "listed", "vol1", "vol2"]);
  });
});

describe("arrival text", () => {
  const now = Date.parse("2026-12-10T12:00:00Z");
  it("minutes, hours and days for recent arrivals, month and year after two months", () => {
    expect(arrivalText("2026-12-10T11:20:00Z", now)).toBe("40m ago");
    expect(arrivalText("2026-12-10T07:00:00Z", now)).toBe("5h ago");
    expect(arrivalText("2026-11-28T12:00:00Z", now)).toBe("12d ago");
    expect(arrivalText("2026-02-11T11:14:22Z", now)).toBe("Since Feb 2026");
    expect(arrivalText(null, now)).toBeNull();
  });
});
