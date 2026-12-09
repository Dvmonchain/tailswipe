import { describe, expect, it } from "vitest";
import { clampWords, explainRisk, templateSummary } from "./template";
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
    expect(templateSummary(base)).toContain("Main risk: it's very new, with almost no track record.");
    expect(
      templateSummary({
        ...base,
        level: "red",
        topRisk: "Freeze authority active — the creator can freeze your tokens",
      }),
    ).toContain("High risk: the creator can freeze holders' tokens.");
  });
  it("mentions a caveat for green tokens when there is one", () => {
    const s = templateSummary({ ...base, level: "green", topRisk: "Top 10 wallets hold 75% — concentrated" });
    expect(s).toContain("one thing to watch: a few wallets own a big share and could dump");
  });
  it("uses a neutral line for clean green tokens", () => {
    expect(templateSummary({ ...base, level: "green", topRisk: null })).toContain("Passes our safety checks");
  });
  it("never gives buy/sell advice or hype", () => {
    const s = templateSummary(base).toLowerCase();
    for (const w of ["buy now", "moon", "guaranteed", "should buy", "100x"]) expect(s).not.toContain(w);
  });
  it("says flat instead of 0%", () => {
    expect(templateSummary({ ...base, change24hPct: 0.2 })).toContain("Price flat today");
  });
  it("handles unknown data without inventing numbers", () => {
    const s = templateSummary({
      ...base,
      ageHours: null,
      liquidityUsd: null,
      volume24hUsd: null,
      change24hPct: null,
    });
    expect(s).toContain("launch date is unknown");
    expect(s).not.toMatch(/\{\{usd:/);
  });
});

describe("template wording", () => {
  it("doesn't repeat the age as the risk", () => {
    const s = templateSummary({ ...base, ageHours: 23, topRisk: "Pool is 23 hours old — very new" });
    expect(s.match(/23 hours/g)?.length).toBe(1);
  });
  it("describes trading pace relative to liquidity", () => {
    expect(templateSummary({ ...base, volume24hUsd: 30 * 240_000 })).toContain("Very heavy trading");
    expect(templateSummary({ ...base, volume24hUsd: 10_000 })).toContain("Quiet trading");
  });
  it("falls back to the raw reason when there is no explainer", () => {
    expect(explainRisk("Something new happened")).toBe("something new happened");
  });
  it("stays within 40 words even with everything present", () => {
    const s = templateSummary({
      ...base,
      dex: "Meteora DLMM",
      topRisk: "Couldn't verify mint or freeze authority",
    });
    expect(s.split(/\s+/).length).toBeLessThanOrEqual(40);
    expect(s.endsWith("…")).toBe(false);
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
