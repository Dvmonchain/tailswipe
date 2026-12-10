import { describe, expect, it } from "vitest";
import { base64ToBytes, bytesToBase64 } from "@/lib/solana/base64";
import { SOL_MINT, SOL_RESERVE_LAMPORTS, USDC_MINT } from "./constants";
import { friendlyExecuteError, friendlyOrderError, isUserRejection } from "./errors";
import { inputUsdValue, planBuy } from "./plan";
import { JupOrderSchema } from "./types";
import sample from "@/docs/samples/jupiter_order_quote.json";

describe("planBuy", () => {
  it("converts USD to lamports, rounding down", () => {
    const p = planBuy({ amountUsd: 1, pay: "SOL", solPriceUsd: 61, balances: null });
    expect(p.inputMint).toBe(SOL_MINT);
    expect(p.amount).toBe(String(Math.floor((1 / 61) * 1e9)));
    expect(p.problem).toBeNull();
  });

  it("flags insufficient SOL including the reserve", () => {
    const lamports = Math.floor((1 / 61) * 1e9);
    const p = planBuy({
      amountUsd: 1,
      pay: "SOL",
      solPriceUsd: 61,
      balances: { lamports: lamports + SOL_RESERVE_LAMPORTS - 1, usdcUnits: 0 },
    });
    expect(p.problem).toMatchObject({
      kind: "INSUFFICIENT_SOL",
      needLamports: lamports + SOL_RESERVE_LAMPORTS,
    });
    const ok = planBuy({
      amountUsd: 1,
      pay: "SOL",
      solPriceUsd: 61,
      balances: { lamports: lamports + SOL_RESERVE_LAMPORTS, usdcUnits: 0 },
    });
    expect(ok.problem).toBeNull();
  });

  it("plans USDC buys in micro-units", () => {
    const p = planBuy({
      amountUsd: 5,
      pay: "USDC",
      solPriceUsd: null,
      balances: { lamports: 0, usdcUnits: 4_999_999 },
    });
    expect(p.inputMint).toBe(USDC_MINT);
    expect(p.amount).toBe("5000000");
    expect(p.problem?.kind).toBe("INSUFFICIENT_USDC");
  });

  it("rejects bad amounts and missing price", () => {
    expect(planBuy({ amountUsd: 0, pay: "SOL", solPriceUsd: 61, balances: null }).problem?.kind).toBe(
      "BAD_AMOUNT",
    );
    expect(
      planBuy({ amountUsd: Number.NaN, pay: "SOL", solPriceUsd: 61, balances: null }).problem?.kind,
    ).toBe("BAD_AMOUNT");
    // No fixed maximum: $5,000 plans fine (limits are shown in the buy sheet, never silent).
    expect(planBuy({ amountUsd: 5000, pay: "USDC", solPriceUsd: 61, balances: null }).problem).toBeNull();
    expect(planBuy({ amountUsd: 1, pay: "SOL", solPriceUsd: null, balances: null }).problem?.kind).toBe(
      "NO_PRICE",
    );
  });
});

describe("inputUsdValue", () => {
  it("values SOL and USDC inputs, rejects others", () => {
    expect(inputUsdValue(SOL_MINT, BigInt(1_000_000_000), 60)).toBe(60);
    expect(inputUsdValue(USDC_MINT, BigInt(2_500_000), 60)).toBe(2.5);
    expect(inputUsdValue("Other1111111111111111111111111111111111111", BigInt(1), 60)).toBeNull();
  });
});

describe("Jupiter schemas", () => {
  it("parses the saved keyless quote sample", () => {
    const o = JupOrderSchema.parse(sample);
    expect(o.transaction).toBeNull();
    expect(Number(o.outAmount)).toBeGreaterThan(0);
  });
});

describe("errors", () => {
  it("maps order errors by router", () => {
    expect(friendlyOrderError("metis", 2)).toMatch(/SOL/);
    expect(friendlyOrderError("jupiterz", 2)).toMatch(/token account/);
  });
  it("maps execute errors", () => {
    expect(friendlyExecuteError(-1005)).toMatch(/Nothing was spent/);
    expect(friendlyExecuteError(-9999)).toMatch(/Solscan/);
  });
  it("detects wallet rejections", () => {
    expect(isUserRejection(new Error("User rejected the request."))).toBe(true);
    expect(isUserRejection({ code: 4001 })).toBe(true);
    expect(isUserRejection(new Error("Network down"))).toBe(false);
  });
});

describe("base64", () => {
  it("round-trips bytes", () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 255, 128]);
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
  });
});
