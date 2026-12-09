import { describe, expect, it } from "vitest";
import { computeRwaQuality, RWA_CONFIG, trackingDeviationPct, type RwaQualityInput } from "./rwa";

// A healthy xStocks-like token: recognised issuer, deep liquidity, tight tracking.
const good: RwaQualityInput = {
  issuerRecognized: true,
  issuerName: "xStocks",
  solanaLiquidityUsd: 2_400_000,
  solanaPriceUsd: 133.4,
  referencePriceUsd: 133.2,
  solanaVolume24hUsd: 850_000,
  venueCount: 40,
  holderCount: 20_000,
  mintAuthority: true,
  freezeAuthority: true,
};

const factor = (input: RwaQualityInput, key: string) =>
  computeRwaQuality(input).factors.find((f) => f.key === key)!;

describe("Asset Quality Score", () => {
  it("rates a healthy tokenized stock green, and issuer controls are only informational", () => {
    const r = computeRwaQuality(good);
    expect(r.kind).toBe("quality");
    expect(r.level).toBe("green");
    expect(r.score).toBeGreaterThanOrEqual(90);
    expect(r.flags).toEqual([]);
    const info = r.reasonDetails.find((x) => x.text.startsWith("Issuer-controlled"));
    expect(info?.tone).toBe("info");
  });

  it("weights add up to 100%", () => {
    const sum = Object.values(RWA_CONFIG.weights).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 10);
  });

  describe("issuer", () => {
    it("unknown issuer is a hard red flag", () => {
      const r = computeRwaQuality({ ...good, issuerRecognized: false, issuerName: null });
      expect(r.flags).toContain("UNKNOWN_ISSUER");
      expect(r.level).toBe("red");
      expect(r.score).toBeLessThanOrEqual(RWA_CONFIG.hardFlagScoreCap);
      expect(factor({ ...good, issuerRecognized: false }, "issuer").score).toBe(0);
    });
  });

  describe("liquidity", () => {
    it("zero Solana liquidity is a hard red flag", () => {
      const r = computeRwaQuality({ ...good, solanaLiquidityUsd: 0 });
      expect(r.flags).toContain("NO_SOLANA_LIQUIDITY");
      expect(r.level).toBe("red");
    });
    it("thin liquidity scores low and warns; deep liquidity scores high", () => {
      expect(factor({ ...good, solanaLiquidityUsd: 2_000 }, "liquidity").score).toBeLessThan(30);
      const thin = computeRwaQuality({ ...good, solanaLiquidityUsd: 2_000 });
      expect(
        thin.reasonDetails.some((x) => x.tone === "warn" && x.text.startsWith("Thin Solana liquidity")),
      ).toBe(true);
      expect(factor({ ...good, solanaLiquidityUsd: 1_000_000 }, "liquidity").score).toBe(95);
      expect(factor({ ...good, solanaLiquidityUsd: 10_000_000 }, "liquidity").score).toBe(100);
    });
    it("unknown liquidity is left out, not treated as zero", () => {
      const r = computeRwaQuality({ ...good, solanaLiquidityUsd: null });
      expect(factor({ ...good, solanaLiquidityUsd: null }, "liquidity").score).toBeNull();
      expect(r.flags).not.toContain("NO_SOLANA_LIQUIDITY");
    });
  });

  describe("price tracking vs. market average", () => {
    it("computes signed premium/discount", () => {
      expect(trackingDeviationPct({ solanaPriceUsd: 102, referencePriceUsd: 100 })).toBeCloseTo(2, 10);
      expect(trackingDeviationPct({ solanaPriceUsd: 97, referencePriceUsd: 100 })).toBeCloseTo(-3, 10);
      expect(
        trackingDeviationPct({ solanaPriceUsd: 10, referencePriceUsd: 100, referenceRatio: 0.1 }),
      ).toBeCloseTo(0, 10);
      expect(trackingDeviationPct({ solanaPriceUsd: null, referencePriceUsd: 100 })).toBeNull();
      expect(trackingDeviationPct({ solanaPriceUsd: 1, referencePriceUsd: 0 })).toBeNull();
    });
    it("2% is fine, just over 2% warns, over 5% is a hard red flag", () => {
      const at2 = computeRwaQuality({ ...good, solanaPriceUsd: 102, referencePriceUsd: 100 });
      expect(at2.reasonDetails.some((x) => x.tone === "warn" && x.text.includes("market average"))).toBe(
        false,
      );
      const over2 = computeRwaQuality({ ...good, solanaPriceUsd: 102.5, referencePriceUsd: 100 });
      expect(over2.reasonDetails.some((x) => x.tone === "warn" && x.text.includes("market average"))).toBe(
        true,
      );
      const at5 = computeRwaQuality({ ...good, solanaPriceUsd: 95, referencePriceUsd: 100 });
      expect(at5.flags).not.toContain("TRACKING_DEVIATION");
      const over5 = computeRwaQuality({ ...good, solanaPriceUsd: 94.9, referencePriceUsd: 100 });
      expect(over5.flags).toContain("TRACKING_DEVIATION");
      expect(over5.level).toBe("red");
    });
    it("never claims a comparison with the underlying asset", () => {
      const r = computeRwaQuality({ ...good, solanaPriceUsd: 110, referencePriceUsd: 100 });
      expect(r.reasons.join(" ")).not.toMatch(/underlying/i);
      expect(factor(good, "tracking").label).toBe("Price vs. market average");
    });
    it("no reference price: factor unknown and its weight is shared out", () => {
      const r = computeRwaQuality({ ...good, referencePriceUsd: null });
      expect(factor({ ...good, referencePriceUsd: null }, "tracking").score).toBeNull();
      expect(r.trackingPct).toBeNull();
      expect(r.level).toBe("green");
    });
  });

  describe("volume, venues, holders", () => {
    it("very low volume warns and scores low", () => {
      const r = computeRwaQuality({ ...good, solanaVolume24hUsd: 200 });
      expect(factor({ ...good, solanaVolume24hUsd: 200 }, "volume").score).toBeLessThan(25);
      expect(
        r.reasonDetails.some((x) => x.text.startsWith("Low trading activity") && x.tone === "warn"),
      ).toBe(true);
    });
  });

  describe("thin markets (v2)", () => {
    // Real FLWS case (8 Dec 2026): recognised issuer, tight tracking, $31K liquidity, $8.5K volume.
    const flws: RwaQualityInput = {
      ...good,
      issuerName: "Backpack Securities",
      solanaLiquidityUsd: 31_300,
      solanaVolume24hUsd: 8_520,
      venueCount: 5,
      holderCount: 900,
    };
    it("Solana liquidity under $50K caps the score at yellow (max 69)", () => {
      const r = computeRwaQuality(flws);
      expect(r.score).toBeLessThanOrEqual(69);
      expect(r.level).toBe("yellow");
      expect(
        r.reasonDetails.some(
          (x) => x.text.startsWith("Solana liquidity under {{usd:50000}}") && x.tone === "warn",
        ),
      ).toBe(true);
    });
    it("24h volume under $10K adds a Low trading activity reason", () => {
      const r = computeRwaQuality(flws);
      const low = r.reasonDetails.find((x) => x.text.startsWith("Low trading activity"));
      expect(low?.tone).toBe("warn");
      expect(low?.text).toContain("{{usd:8520}}");
      expect(
        computeRwaQuality({ ...good, solanaVolume24hUsd: 10_000 }).reasonDetails.some((x) =>
          x.text.startsWith("Low trading"),
        ),
      ).toBe(false);
    });
    it("$50K and above is not capped; unknown liquidity (RFQ) is not treated as thin", () => {
      expect(computeRwaQuality({ ...good, solanaLiquidityUsd: 50_000 }).level).toBe("green");
      const rfq = computeRwaQuality({ ...good, solanaLiquidityUsd: null, solanaVolume24hUsd: null });
      expect(rfq.level).toBe("green");
      expect(rfq.reasonDetails.some((x) => /Low trading|Solana liquidity under/.test(x.text))).toBe(false);
    });
    it("venue count scales on a log curve and is unknown when missing", () => {
      expect(factor({ ...good, venueCount: 1 }, "venues").score).toBe(20);
      expect(factor({ ...good, venueCount: 30 }, "venues").score).toBe(100);
      expect(factor({ ...good, venueCount: null }, "venues").score).toBeNull();
    });
    it("holders scale on a log curve", () => {
      expect(factor({ ...good, holderCount: 100 }, "holders").score).toBe(40);
      expect(factor({ ...good, holderCount: 0 }, "holders").score).toBe(0);
    });
  });

  describe("levels", () => {
    it("green at 70, yellow at 45, otherwise red", () => {
      const mid: RwaQualityInput = {
        ...good,
        solanaLiquidityUsd: 15_000,
        solanaVolume24hUsd: 2_000,
        venueCount: 3,
        holderCount: 300,
      };
      const r = computeRwaQuality(mid);
      expect(r.score).toBeGreaterThanOrEqual(45);
      expect(r.score).toBeLessThan(70);
      expect(r.level).toBe("yellow");
    });
  });
});
