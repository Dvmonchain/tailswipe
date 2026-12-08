import { describe, expect, it } from "vitest";
import { csvAttribution, csvCell, rowsToCsv } from "@/lib/export/csv";
import stocks from "@/e2e/fixtures/assets-stocks-green.json";
import { AssetRowSchema } from "@/lib/assets/types";
import { parseCompareIds, periodChange, toPctSeries } from "./series";

describe("compare series", () => {
  it("parses up to 3 unique ids", () => {
    expect(parseCompareIds("a, b,a,,c,d")).toEqual(["a", "b", "c"]);
    expect(parseCompareIds(null)).toEqual([]);
  });

  it("indexes prices to % change from the first valid price", () => {
    const s = toPctSeries([
      [1, null],
      [2, 50],
      [3, 0],
      [4, 75],
      [5, 25],
    ]);
    expect(s).toEqual([
      [2, 0],
      [4, 50],
      [5, -50],
    ]);
    expect(periodChange(s)).toBe(-50);
    expect(toPctSeries([])).toEqual([]);
    expect(periodChange([])).toBeNull();
  });
});

const ASSET_ROW_FIXTURE = AssetRowSchema.parse(stocks.rows[0]);

describe("CSV export", () => {
  it("first line is the CoinGecko attribution with a UTC timestamp", () => {
    expect(csvAttribution(new Date("2026-12-11T09:05:07.123Z"))).toBe(
      "# Data by CoinGecko API — exported 2026-12-11 09:05:07 UTC",
    );
  });

  it("quotes and defuses cells", () => {
    expect(csvCell('Say "hi", ok')).toBe('"Say ""hi"", ok"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell(-2.5)).toBe("-2.5");
    expect(csvCell(null)).toBe("");
    expect(csvCell(Number.NaN)).toBe("");
  });

  it("writes attribution, header and one line per row", () => {
    const csv = rowsToCsv([ASSET_ROW_FIXTURE], new Date("2026-12-11T00:00:00Z"));
    const lines = csv.trim().split("\r\n");
    expect(lines[0]).toMatch(/^# Data by CoinGecko API — exported 2026-12-11 00:00:00 UTC$/);
    expect(lines[1]!.startsWith("Asset,Symbol,Class,Price (USD)")).toBe(true);
    expect(lines).toHaveLength(3);
    expect(lines[2]).toContain("Tesla xStock,TSLAX,stock,");
    expect(lines[2]).toContain("Quality: Strong");
    expect(lines[2]).toContain("xStocks");
  });
});
