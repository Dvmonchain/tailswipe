import { describe, expect, it } from "vitest";
import feed from "@/e2e/fixtures/feed.json";
import type { FeedCard } from "@/lib/feed/types";
import { buildActionGet } from "./action";

const card = feed.cards[0] as unknown as FeedCard;
const origin = "https://tailswipe.example";

describe("buildActionGet", () => {
  it("offers $1/$5/$10 and a capped custom amount", () => {
    const a = buildActionGet({ ...card, safety: { ...card.safety, level: "green" } }, origin);
    expect(a.type).toBe("action");
    expect(a.icon).toBe(`${origin}/api/actions/image/${card.mint}`);
    expect(a.links!.actions.map((l) => l.label)).toEqual(["Buy $1", "Buy $5", "Buy $10", "Buy"]);
    expect(a.links!.actions[0]!.href).toBe(`${origin}/api/actions/buy/${card.mint}?amount=1`);
    expect(a.links!.actions[3]!.parameters![0]).toMatchObject({ name: "amount", min: 1, max: 100 });
    expect(a.disabled).toBeUndefined();
  });

  it("renders money tokens in USD and keeps the attribution", () => {
    const a = buildActionGet({ ...card, summary: "Thin pool: {{usd:20000}} of liquidity." }, origin);
    expect(a.description).toContain("$20K of liquidity");
    expect(a.description).not.toContain("{{");
    expect(a.description).toContain("Data by CoinGecko API");
  });

  it("disables red tokens with an explanation", () => {
    const a = buildActionGet({ ...card, safety: { ...card.safety, level: "red", score: 20 } }, origin);
    expect(a.disabled).toBe(true);
    expect(a.error?.message).toMatch(/High risk/);
  });
});
