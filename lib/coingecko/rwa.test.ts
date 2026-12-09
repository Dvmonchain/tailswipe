import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { RwaChartSchema, RwaDetailSchema, RwaIssuerSchema, RwaMarketSchema, RwaTickersSchema } from "./rwa";

const sample = (name: string) => JSON.parse(readFileSync(`docs/samples/${name}.json`, "utf8"));

describe("RWA schemas accept the real (sanitized) samples", () => {
  it("markets", () => expect(z.array(RwaMarketSchema).safeParse(sample("rwa_markets")).success).toBe(true));
  it("detail, with Solana mints and issuers", () => {
    const d = RwaDetailSchema.parse(sample("rwa_detail"));
    expect(d.tokens?.some((t) => t.platforms?.solana && t.issuer_details?.id)).toBe(true);
  });
  it("issuers", () =>
    expect(z.array(RwaIssuerSchema).safeParse(sample("rwa_issuers_list")).success).toBe(true));
  it("tickers", () => expect(RwaTickersSchema.safeParse(sample("rwa_tickers")).success).toBe(true));
  it("market chart", () => expect(RwaChartSchema.safeParse(sample("rwa_market_chart")).success).toBe(true));
});
