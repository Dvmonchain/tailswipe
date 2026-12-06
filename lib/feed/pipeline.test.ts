import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PoolListSchema, TokenInfoSchema } from "@/lib/coingecko/schemas";
import { ageHoursFrom, buildCard, selectCandidates, stripNetwork } from "./pipeline";

/** Real (trimmed) CoinGecko responses captured in Phase 0. */
const sample = (name: string) =>
  JSON.parse(readFileSync(new URL(`../../docs/samples/${name}.json`, import.meta.url), "utf8")).sample;

const SOL = "So11111111111111111111111111111111111111112";

describe("response parsing (real samples)", () => {
  it("trending pools sample matches PoolListSchema", () => {
    expect(PoolListSchema.safeParse(sample("trending_pools")).success).toBe(true);
  });
  it("new pools and megafilter samples match PoolListSchema", () => {
    expect(PoolListSchema.safeParse(sample("new_pools")).success).toBe(true);
    expect(PoolListSchema.safeParse(sample("megafilter")).success).toBe(true);
  });
  it("token info sample matches TokenInfoSchema", () => {
    expect(TokenInfoSchema.safeParse(sample("token_info")).success).toBe(true);
  });
  it("rejects a malformed pool list", () => {
    expect(PoolListSchema.safeParse({ data: [{ id: 1 }] }).success).toBe(false);
  });
});

describe("helpers", () => {
  it("stripNetwork removes the solana_ prefix", () => {
    expect(stripNetwork("solana_ABC")).toBe("ABC");
    expect(stripNetwork(null)).toBeNull();
  });
  it("ageHoursFrom computes hours and handles bad input", () => {
    const now = Date.parse("2026-12-06T12:00:00Z");
    expect(ageHoursFrom("2026-12-06T09:00:00Z", now)).toBe(3);
    expect(ageHoursFrom(null, now)).toBeNull();
    expect(ageHoursFrom("not a date", now)).toBeNull();
  });
});

describe("selectCandidates", () => {
  const pool = (id: string, baseMint: string) => ({
    id,
    type: "pool",
    attributes: { address: id },
    relationships: {
      base_token: { data: { id: `solana_${baseMint}`, type: "token" } },
      quote_token: { data: { id: `solana_${SOL}`, type: "token" } },
      dex: { data: { id: "raydium", type: "dex" } },
    },
  });
  const token = (mint: string, symbol: string) => ({
    id: `solana_${mint}`,
    type: "token",
    attributes: { address: mint, symbol, name: symbol },
  });

  it("dedupes by base mint, keeping the first (highest-ranked) pool", () => {
    const out = selectCandidates({
      data: [pool("p1", "MintA"), pool("p2", "MintA"), pool("p3", "MintB")],
      included: [token("MintA", "AAA"), token("MintB", "BBB")],
    });
    expect(out.map((c) => [c.pool.id, c.mint])).toEqual([
      ["p1", "MintA"],
      ["p3", "MintB"],
    ]);
  });

  it("drops SOL/stables by mint and impersonators by symbol", () => {
    const out = selectCandidates({
      data: [pool("p1", SOL), pool("p2", "FakeUsdcMint"), pool("p3", "MintC")],
      included: [token(SOL, "SOL"), token("FakeUsdcMint", "USDC"), token("MintC", "CCC")],
    });
    expect(out.map((c) => c.mint)).toEqual(["MintC"]);
  });

  it("works on the real trending sample", () => {
    const list = PoolListSchema.parse(sample("trending_pools"));
    const out = selectCandidates(list);
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((c) => c.mint !== SOL)).toBe(true);
  });
});

describe("buildCard", () => {
  const list = PoolListSchema.parse(sample("trending_pools"));
  const info = TokenInfoSchema.parse(sample("token_info")).data.attributes;
  const candidate = selectCandidates(list).find((c) => c.mint === info.address) ?? selectCandidates(list)[0]!;

  it("builds a complete card with safety and a template summary", () => {
    const card = buildCard(candidate, info, Date.parse("2026-12-06T14:00:00Z"));
    expect(card.mint).toBe(candidate.mint);
    expect(["green", "yellow", "red"]).toContain(card.safety.level);
    expect(card.safety.reasons.length).toBeGreaterThan(0);
    expect(card.summary.length).toBeGreaterThan(20);
    expect(card.summarySource).toBe("template");
    expect(typeof card.priceUsd).toBe("number");
  });

  it("missing token info yields unknowns, not invented data", () => {
    const card = buildCard(candidate, null);
    expect(card.holders).toBeNull();
    expect(card.top10Pct).toBeNull();
    expect(card.safety.reasons.map((r) => r.text)).toContain("Couldn't verify mint or freeze authority");
  });
});
