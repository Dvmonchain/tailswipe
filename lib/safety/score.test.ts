import { describe, expect, it } from "vitest";
import { SAFETY_CONFIG } from "./config";
import { computeSafety, interpolate, toTriState, type SafetyInput } from "./score";

/** A healthy, well-established token: should land green. */
const healthy: SafetyInput = {
  gtScore: 85,
  isHoneypot: "no",
  mintAuthority: "no",
  freezeAuthority: "no",
  liquidityUsd: 1_500_000,
  ageHours: 24 * 90,
  holderCount: 25_000,
  top10Pct: 20,
  buys24h: 4_000,
  sells24h: 3_500,
  priceChange1hPct: 2,
  developerHoldingPct: 1,
};

const withInput = (patch: Partial<SafetyInput>) => computeSafety({ ...healthy, ...patch });

describe("toTriState", () => {
  it("normalizes every CoinGecko shape", () => {
    expect(toTriState("yes")).toBe("yes");
    expect(toTriState(true)).toBe("yes");
    expect(toTriState("no")).toBe("no");
    expect(toTriState(false)).toBe("no");
    expect(toTriState("unknown")).toBe("unknown");
    expect(toTriState(null)).toBe("unknown");
    expect(toTriState(undefined)).toBe("unknown");
  });
});

describe("interpolate", () => {
  const pts = [
    [0, 0],
    [10, 100],
  ] as const;
  it("clamps below and above", () => {
    expect(interpolate(-5, pts)).toBe(0);
    expect(interpolate(50, pts)).toBe(100);
  });
  it("interpolates linearly", () => {
    expect(interpolate(5, pts)).toBe(50);
  });
  it("interpolates on log scale", () => {
    const logPts = [
      [10, 0],
      [1000, 100],
    ] as const;
    expect(interpolate(100, logPts, true)).toBeCloseTo(50);
  });
});

describe("computeSafety — baseline", () => {
  it("rates a healthy established token green with high confidence", () => {
    const r = computeSafety(healthy);
    expect(r.level).toBe("green");
    expect(r.score).toBeGreaterThanOrEqual(SAFETY_CONFIG.levels.green);
    expect(r.confidence).toBe("high");
    expect(r.flags).toEqual([]);
    expect(r.reasons.length).toBeGreaterThanOrEqual(3);
  });

  it("returns all six weighted factors", () => {
    const r = computeSafety(healthy);
    expect(r.factors.map((f) => f.key).sort()).toEqual(
      ["age", "gtScore", "holders", "liquidity", "txHealth", "volatility"].sort(),
    );
    const totalWeight = r.factors.reduce((a, f) => a + f.weight, 0);
    expect(totalWeight).toBeCloseTo(1);
  });
});

describe("computeSafety — hard red flags", () => {
  it.each([
    ["HONEYPOT", { isHoneypot: "yes" as const }],
    ["FREEZE_AUTHORITY", { freezeAuthority: "yes" as const }],
    ["MINT_AUTHORITY", { mintAuthority: "yes" as const }],
    ["LOW_LIQUIDITY", { liquidityUsd: 9_999 }],
    ["NO_SELLS", { buys24h: 21, sells24h: 0 }],
  ])("%s forces red and caps the score", (flag, patch) => {
    const r = withInput(patch);
    expect(r.flags).toContain(flag);
    expect(r.level).toBe("red");
    expect(r.score).toBeLessThanOrEqual(SAFETY_CONFIG.hardFlagScoreCap);
    expect(r.reasonDetails[0]?.tone).toBe("bad");
  });

  it("liquidity exactly at the minimum is not a hard flag", () => {
    expect(withInput({ liquidityUsd: 10_000 }).flags).not.toContain("LOW_LIQUIDITY");
  });

  it("no-sells pattern needs strictly more than 20 buys", () => {
    expect(withInput({ buys24h: 20, sells24h: 0 }).flags).not.toContain("NO_SELLS");
    expect(withInput({ buys24h: 21, sells24h: 0 }).flags).toContain("NO_SELLS");
  });

  it("unknown honeypot status is not a hard flag", () => {
    expect(withInput({ isHoneypot: "unknown" }).flags).not.toContain("HONEYPOT");
  });

  it("collects multiple flags at once", () => {
    const r = withInput({ mintAuthority: "yes", freezeAuthority: "yes" });
    expect(r.flags).toEqual(expect.arrayContaining(["MINT_AUTHORITY", "FREEZE_AUTHORITY"]));
  });
});

describe("computeSafety — level boundaries", () => {
  // Use a config with a single factor so the score equals the GT score.
  const gtOnly = {
    ...SAFETY_CONFIG,
    weights: { gtScore: 1, liquidity: 0, age: 0, holders: 0, txHealth: 0, volatility: 0 },
  } as unknown as typeof SAFETY_CONFIG; // cast: weights are literal types in the const config
  const at = (gt: number) => computeSafety({ ...healthy, gtScore: gt }, gtOnly);

  it("70 is green, 69 is yellow", () => {
    expect(at(70).level).toBe("green");
    expect(at(69).level).toBe("yellow");
  });
  it("45 is yellow, 44 is red", () => {
    expect(at(45).level).toBe("yellow");
    expect(at(44).level).toBe("red");
  });
});

describe("computeSafety — unknown data", () => {
  const allUnknown: SafetyInput = {
    gtScore: null,
    isHoneypot: "unknown",
    mintAuthority: "unknown",
    freezeAuthority: "unknown",
    liquidityUsd: null,
    ageHours: null,
    holderCount: null,
    top10Pct: null,
    buys24h: null,
    sells24h: null,
    priceChange1hPct: null,
  };

  it("everything unknown → low confidence, red, score 0, never invents data", () => {
    const r = computeSafety(allUnknown);
    expect(r.confidence).toBe("low");
    expect(r.score).toBe(0);
    expect(r.level).toBe("red");
    expect(r.factors.every((f) => f.score === null && f.value === "unknown")).toBe(true);
  });

  it("missing a big chunk of data can't be green", () => {
    const r = withInput({ gtScore: null, holderCount: null, top10Pct: null });
    expect(r.confidence).toBe("low");
    expect(r.reasons).toContain("Limited market data — treat with extra caution");
    expect(r.level).not.toBe("green");
    expect(r.score).toBeLessThanOrEqual(SAFETY_CONFIG.lowConfidenceScoreCap);
  });

  it("small gaps lower confidence to medium but can stay green", () => {
    const r = withInput({ priceChange1hPct: null });
    expect(r.confidence).toBe("medium");
    expect(r.level).toBe("green");
  });

  it("both authorities unknown on an unverified token → low confidence, capped below green", () => {
    const r = withInput({ mintAuthority: "unknown", freezeAuthority: "unknown", gtVerified: false });
    expect(r.confidence).toBe("low");
    expect(r.level).not.toBe("green");
    expect(r.reasons).toContain("Couldn't verify mint or freeze authority");
    expect(r.reasons).not.toContain("Limited market data — treat with extra caution");
  });

  it("both authorities unknown on a CoinGecko-verified token → medium confidence, can be green", () => {
    const r = withInput({ mintAuthority: "unknown", freezeAuthority: "unknown", gtVerified: true });
    expect(r.confidence).toBe("medium");
    expect(r.level).toBe("green");
    expect(r.reasonDetails.slice(0, 3).map((x) => x.text)).toContain(
      "Couldn't verify mint or freeze authority",
    );
  });

  it("one authority unknown is named specifically", () => {
    expect(withInput({ mintAuthority: "unknown" }).reasons).toContain("Mint authority status unknown");
    expect(withInput({ freezeAuthority: "unknown" }).reasons).toContain("Freeze authority status unknown");
  });
});

describe("computeSafety — reasons", () => {
  it("very new pool is called out", () => {
    const r = withInput({ ageHours: 3 });
    expect(r.reasons).toContain("Pool is 3 hours old — very new");
  });

  it("healthy liquidity is described with compact USD", () => {
    expect(withInput({ liquidityUsd: 240_000 }).reasons).toContain("Liquidity {{usd:240000}} — moderate");
    expect(withInput({ liquidityUsd: 260_000 }).reasons).toContain("Liquidity {{usd:260000}} — healthy");
  });

  it("renounced authorities appear as positives", () => {
    const r = computeSafety(healthy);
    expect(r.reasons).toContain("Mint authority renounced");
    expect(r.reasonDetails.find((x) => x.text === "Mint authority renounced")?.tone).toBe("good");
  });

  it("concentration and extreme swings are warnings", () => {
    const r = withInput({ top10Pct: 65, priceChange1hPct: -45 });
    expect(r.reasons).toContain("Top 10 wallets hold 65% — concentrated");
    expect(r.reasons.some((x) => x.includes("extreme swings"))).toBe(true);
  });

  it("green tokens still surface a warning in the top 3", () => {
    const r = withInput({ ageHours: 10 });
    if (r.level === "green") {
      expect(r.reasonDetails.slice(0, 3).some((x) => x.tone === "warn" || x.tone === "bad")).toBe(true);
    }
  });

  it("yellow/red tokens lead with their biggest problem", () => {
    const r = withInput({ gtScore: 20, liquidityUsd: 15_000, ageHours: 2 });
    expect(r.level).not.toBe("green");
    expect(["warn", "bad"]).toContain(r.reasonDetails[0]?.tone);
  });

  it("lopsided buy/sell ratio is flagged", () => {
    const r = withInput({ buys24h: 1000, sells24h: 50 });
    expect(r.reasons.some((x) => x.startsWith("Lopsided trading"))).toBe(true);
  });

  it("lopsided trading needs a minimum number of trades to be meaningful", () => {
    const r = withInput({ buys24h: 3, sells24h: 0 });
    expect(r.reasons.some((x) => x.startsWith("Lopsided trading"))).toBe(false);
  });

  it("a huge 24h pump is called out and drags volatility down", () => {
    const calm = withInput({ priceChange1hPct: 2, priceChange24hPct: 10 });
    const pumped = withInput({ priceChange1hPct: 2, priceChange24hPct: 1650 });
    expect(pumped.reasons).toContain("Price moved +1650% in 24h — extreme swings");
    const vol = (r: typeof calm) => r.factors.find((f) => f.key === "volatility")!.score!;
    expect(vol(pumped)).toBeLessThan(vol(calm));
    expect(pumped.score).toBeLessThan(calm.score);
  });

  it("high developer holding is warned", () => {
    expect(withInput({ developerHoldingPct: 15 }).reasons).toContain("Developer wallet holds 15% of supply");
  });
});

describe("computeSafety — monotonicity", () => {
  it("more liquidity never lowers the score", () => {
    let prev = -1;
    for (const l of [10_000, 30_000, 100_000, 500_000, 2_000_000, 10_000_000]) {
      const s = withInput({ liquidityUsd: l }).score;
      expect(s).toBeGreaterThanOrEqual(prev);
      prev = s;
    }
  });
  it("older pools never score lower", () => {
    let prev = -1;
    for (const h of [0.5, 2, 12, 48, 200, 2000]) {
      const s = withInput({ ageHours: h }).score;
      expect(s).toBeGreaterThanOrEqual(prev);
      prev = s;
    }
  });
});
