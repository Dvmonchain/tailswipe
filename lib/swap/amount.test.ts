import { describe, expect, it } from "vitest";
import {
  checkAmount,
  floorCents,
  friendlyLocal,
  maxSpendUsd,
  parseAmount,
  RED_MAX_USD,
  searchMaxSize,
  typedDecimals,
} from "./amount";

describe("parseAmount (locale-aware)", () => {
  it.each([
    ["1000", 1000],
    ["1,000", 1000],
    ["1.000,50", 1000.5],
    ["€120", 120],
    ["₦150,000", 150000],
    ["1 000", 1000],
    ["1 000,25", 1000.25],
    ["12.5", 12.5],
    ["12,5", 12.5],
    ["0.250", 0.25],
    ["0,25", 0.25],
    ["1,234,567.89", 1234567.89],
    ["1.234.567,89", 1234567.89],
    [".5", 0.5],
    ["$ 5", 5],
  ])("%s → %s", (input, want) => {
    expect(parseAmount(input)).toBe(want);
  });

  it("€120 is 120, never 11 or 12", () => {
    expect(parseAmount("€120")).toBe(120);
  });

  it.each(["", "abc", "0", "0,00", "1.2.3,4,5", "€"])("%j → null", (input) => {
    expect(parseAmount(input)).toBeNull();
  });

  it("counts typed decimals to echo the amount exactly", () => {
    expect(typedDecimals("120")).toBe(0);
    expect(typedDecimals("1.000,50")).toBe(2);
    expect(typedDecimals("12.25")).toBe(2);
  });
});

describe("friendly local presets", () => {
  it("rounds up to two significant figures, never below the USD value", () => {
    expect(friendlyLocal(1, 0.9192)).toBe(0.92);
    expect(friendlyLocal(5, 0.9192)).toBe(4.6);
    expect(friendlyLocal(10, 0.9192)).toBe(9.2);
    expect(friendlyLocal(1, 1530.4)).toBe(1600);
    expect(friendlyLocal(10, 1530.4)).toBe(16000);
    expect(friendlyLocal(1, 1)).toBe(1);
    expect(friendlyLocal(5, 1)).toBe(5);
  });
});

describe("wallet maximum", () => {
  it("SOL keeps back fees and rent; USDC is the full balance", () => {
    expect(
      maxSpendUsd({ pay: "SOL", balances: { lamports: 1_003_000_000, usdcUnits: 0 }, solPriceUsd: 60 }),
    ).toBe(60);
    expect(
      maxSpendUsd({ pay: "SOL", balances: { lamports: 1_000_000, usdcUnits: 0 }, solPriceUsd: 60 }),
    ).toBe(0);
    expect(
      maxSpendUsd({ pay: "USDC", balances: { lamports: 0, usdcUnits: 25_500_000 }, solPriceUsd: 60 }),
    ).toBe(25.5);
    expect(maxSpendUsd({ pay: "SOL", balances: null, solPriceUsd: 60 })).toBeNull();
  });

  it("floors to cents", () => {
    expect(floorCents(12.349)).toBe(12.34);
    expect(floorCents(0.999)).toBe(0.99);
  });
});

describe("checkAmount: limits, in order, never silent", () => {
  const base = { isRed: false, maxSpendUsd: null, impactPct: null, maxLiquidityUsd: null };

  it("empty and invalid input", () => {
    expect(checkAmount({ ...base, text: "", amountUsd: null }).kind).toBe("empty");
    expect(checkAmount({ ...base, text: "abc", amountUsd: null }).kind).toBe("invalid");
  });

  it("minimum is $1 equivalent", () => {
    expect(checkAmount({ ...base, text: "0.5", amountUsd: 0.5 }).kind).toBe("below_min");
    expect(checkAmount({ ...base, text: "1", amountUsd: 1 }).kind).toBe("ok");
  });

  it("no fixed maximum for green/yellow; $100 cap only on red tokens", () => {
    expect(checkAmount({ ...base, text: "5000", amountUsd: 5000 })).toEqual({
      kind: "ok",
      needsConfirm: true,
    });
    expect(checkAmount({ ...base, isRed: true, text: "150", amountUsd: 150 }).kind).toBe("red_cap");
    expect(checkAmount({ ...base, isRed: true, text: "100", amountUsd: RED_MAX_USD }).kind).toBe("ok");
  });

  it("wallet balance, then liquidity", () => {
    expect(checkAmount({ ...base, maxSpendUsd: 40, text: "50", amountUsd: 50 })).toEqual({
      kind: "over_balance",
      maxUsd: 40,
    });
    expect(
      checkAmount({ ...base, impactPct: -4.2, maxLiquidityUsd: 800, text: "2000", amountUsd: 2000 }),
    ).toEqual({
      kind: "over_liquidity",
      maxUsd: 800,
    });
    expect(checkAmount({ ...base, impactPct: -0.17, text: "100", amountUsd: 100 }).kind).toBe("ok");
  });

  it("large orders need a second tap", () => {
    expect(checkAmount({ ...base, text: "500", amountUsd: 500 })).toEqual({
      kind: "ok",
      needsConfirm: false,
    });
    expect(checkAmount({ ...base, text: "501", amountUsd: 501 })).toEqual({ kind: "ok", needsConfirm: true });
  });
});

describe("max size under 3% impact (geometric bisection)", () => {
  // A pool where impact grows linearly: 1% per $1,000.
  const impactAt = async (usd: number) => usd / 1000;

  it("lands within 10% below the true limit, in few quotes", async () => {
    let calls = 0;
    const max = await searchMaxSize(
      async (u) => {
        calls++;
        return impactAt(u);
      },
      { lo: 1, hi: 100_000 },
    );
    expect(max).not.toBeNull();
    expect(max!).toBeLessThanOrEqual(3000);
    expect(max!).toBeGreaterThan(2700);
    expect(calls).toBeLessThanOrEqual(9);
  });

  it("returns null when even the minimum is too large or unquotable", async () => {
    expect(await searchMaxSize(async () => 5, { lo: 1, hi: 100 })).toBeNull();
    expect(await searchMaxSize(async () => null, { lo: 1, hi: 100 })).toBeNull();
  });
});
