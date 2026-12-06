import { describe, expect, it } from "vitest";
import { clampWords, templateSummary } from "./template";
import type { SummaryInput } from "./types";

const base: SummaryInput = {
  poolAddress: "pool",
  symbol: "TEST",
  name: "Test",
  dex: "Raydium",
  ageHours: 3,
  liquidityUsd: 240_000,
  volume24hUsd: 1_200_000,
  change1hPct: 1,
  change24hPct: 12.4,
  holders: 5_000,
  level: "yellow",
  score: 60,
  topRisk: "Pool is 3 hours old — very new",
  reasons: [],
};

describe("templateSummary", () => {
  it("is at most 40 words", () => {
    expect(templateSummary(base).split(/\s+/).length).toBeLessThanOrEqual(40);
  });
  it("names the main risk for yellow/red", () => {
    expect(templateSummary(base)).toContain("Main risk: pool is 3 hours old — very new.");
    expect(templateSummary({ ...base, level: "red" })).toContain("Main risk:");
  });
  it("mentions a caveat for green tokens when there is one", () => {
    const s = templateSummary({ ...base, level: "green", topRisk: "Top 10 wallets hold 75% — concentrated" });
    expect(s).toContain("one caveat: top 10 wallets hold 75% — concentrated");
  });
  it("uses a neutral line for clean green tokens", () => {
    expect(templateSummary({ ...base, level: "green", topRisk: null })).toContain("Safety checks look solid");
  });
  it("never gives buy/sell advice or hype", () => {
    const s = templateSummary(base).toLowerCase();
    for (const w of ["buy now", "moon", "guaranteed", "should buy", "100x"]) expect(s).not.toContain(w);
  });
  it("says flat instead of 0%", () => {
    expect(templateSummary({ ...base, change24hPct: 0.2 })).toContain("flat today");
  });
  it("handles unknown data without inventing numbers", () => {
    const s = templateSummary({ ...base, ageHours: null, liquidityUsd: null, volume24hUsd: null, change24hPct: null });
    expect(s).toContain("of unknown age");
    expect(s).not.toMatch(/\{\{usd:/);
  });
});

describe("clampWords", () => {
  it("truncates with an ellipsis", () => {
    expect(clampWords("a b c d e", 3)).toBe("a b c…");
  });
  it("leaves short text alone", () => {
    expect(clampWords("a b", 3)).toBe("a b");
  });
});
