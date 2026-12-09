import { describe, expect, it } from "vitest";
import {
  convertUsd,
  detectCurrency,
  formatMoney,
  fromBaseUnits,
  isCurrency,
  lamportsToSol,
  usdRatesFromBtcRates,
  usdToLamports,
  usdToUsdcUnits,
} from "./index";

describe("usdRatesFromBtcRates", () => {
  const btcRates = {
    usd: { value: 90_000 },
    ngn: { value: 90_000 * 1500 },
    eur: { value: 90_000 * 0.9 },
    kes: { value: 90_000 * 130 },
  };
  it("derives USD → X from BTC-denominated rates", () => {
    const r = usdRatesFromBtcRates(btcRates);
    expect(r.USD).toBe(1);
    expect(r.NGN).toBeCloseTo(1500);
    expect(r.EUR).toBeCloseTo(0.9);
    expect(r.KES).toBeCloseTo(130);
  });
  it("omits currencies that are missing", () => {
    expect(usdRatesFromBtcRates(btcRates).GHS).toBeUndefined();
  });
  it("falls back to USD only when usd rate is missing", () => {
    expect(usdRatesFromBtcRates({})).toEqual({ USD: 1 });
  });
});

describe("convertUsd", () => {
  it("multiplies by the rate", () => {
    expect(convertUsd(2, "NGN", { USD: 1, NGN: 1500 })).toBe(3000);
  });
  it("returns null for an unknown rate", () => {
    expect(convertUsd(2, "GHS", { USD: 1 })).toBeNull();
  });
});

describe("detectCurrency", () => {
  it("maps Lagos to NGN", () => expect(detectCurrency("Africa/Lagos")).toBe("NGN"));
  it("maps Nairobi to KES", () => expect(detectCurrency("Africa/Nairobi")).toBe("KES"));
  it("uses locale region when timezone is unknown", () =>
    expect(detectCurrency("Etc/UTC", "en-GH")).toBe("GHS"));
  it("defaults European zones to EUR", () => expect(detectCurrency("Europe/Berlin")).toBe("EUR"));
  it("defaults to USD", () => expect(detectCurrency("America/Chicago", "en-US")).toBe("USD"));
});

describe("isCurrency", () => {
  it("accepts supported codes only", () => {
    expect(isCurrency("NGN")).toBe(true);
    expect(isCurrency("ngn")).toBe(false);
    expect(isCurrency("XYZ")).toBe(false);
  });
});

describe("formatMoney", () => {
  it("formats normal amounts with 2 decimals", () => {
    expect(formatMoney(123.456, "USD")).toBe("$123.46");
  });
  it("drops decimals for large amounts", () => {
    expect(formatMoney(1354.78, "USD")).toBe("$1,355");
  });
  it("keeps significant digits for tiny prices", () => {
    expect(formatMoney(0.000002128, "USD")).toBe("$0.00000213");
  });
  it("uses compact notation when asked", () => {
    expect(formatMoney(1_500_000, "USD", { compact: true })).toBe("$1.5M");
    // Same output in Node and browsers (server-rendered cards must hydrate cleanly).
    expect(formatMoney(1_000_000, "USD", { compact: true })).toBe("$1M");
  });
  it("renders narrow local currency symbols", () => {
    expect(formatMoney(1354.78, "NGN")).toBe("₦1,355");
    expect(formatMoney(0.0702, "NGN")).toBe("₦0.0702");
  });
});

describe("lamports math", () => {
  it("$1 at SOL=$100 → 0.01 SOL", () => {
    expect(usdToLamports(1, 100)).toBe(10_000_000);
  });
  it("rounds down, never overspends", () => {
    // 1 / 60.32 SOL = 0.016578... → floor in lamports
    const l = usdToLamports(1, 60.32);
    expect(l).toBe(Math.floor((1 / 60.32) * 1e9));
    expect(lamportsToSol(l) * 60.32).toBeLessThanOrEqual(1);
  });
  it("rejects non-positive inputs", () => {
    expect(() => usdToLamports(0, 100)).toThrow();
    expect(() => usdToLamports(1, 0)).toThrow();
    expect(() => usdToLamports(-1, 100)).toThrow();
  });
  it("USDC units are 6 decimals", () => {
    expect(usdToUsdcUnits(1)).toBe(1_000_000);
    expect(usdToUsdcUnits(5.1234567)).toBe(5_123_456);
  });
  it("fromBaseUnits handles strings and decimals", () => {
    expect(fromBaseUnits("151660777334045", 6)).toBeCloseTo(151660777.334045);
  });
});

describe("renderMoneyTokens", async () => {
  const { renderMoneyTokens, usdToken, formatUsdCompact } = await import("@/lib/format");
  it("replaces usd tokens with the formatter output", () => {
    const text = `Liquidity ${usdToken(16_300)} — thin`;
    expect(renderMoneyTokens(text, formatUsdCompact)).toBe("Liquidity $16.3K — thin");
    expect(renderMoneyTokens(text, (u) => formatMoney(u * 1355, "NGN", { compact: true }))).toBe(
      "Liquidity ₦22.1M — thin",
    );
  });
  it("leaves text without tokens untouched", () => {
    expect(renderMoneyTokens("Mint authority renounced", formatUsdCompact)).toBe("Mint authority renounced");
  });
});

describe("formatMoney whole option", () => {
  it("rounds button-style amounts to whole units", () => {
    expect(formatMoney(129.87, "KES", { whole: true })).toMatch(/130$/);
    expect(formatMoney(1, "USD", { whole: true })).toBe("$1");
  });
});

describe("subscript prices", () => {
  it("counts the zeros after the decimal point", () => {
    expect(formatMoney(0.0000123, "USD", { subscript: true })).toBe("$0.0₄123");
    expect(formatMoney(0.0001627, "USD", { subscript: true })).toBe("$0.0₃1627");
    expect(formatMoney(0.000002128, "NGN", { subscript: true })).toBe("₦0.0₅2128");
  });
  it("leaves normal-sized prices alone", () => {
    expect(formatMoney(0.0702, "NGN", { subscript: true })).toBe("₦0.0702");
    expect(formatMoney(1.5, "USD", { subscript: true })).toBe("$1.50");
  });
});
