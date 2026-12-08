import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/feed/serve", () => ({ getFeedResponse: vi.fn() }));
const { memeCardToRow } = await import("./memes");
import feed from "../../e2e/fixtures/feed.json" with { type: "json" };
import type { FeedCard } from "@/lib/feed/types";
import { AssetRowSchema } from "./types";

describe("meme card → screener row", () => {
  it("normalises into a valid AssetRow with a Safety score", () => {
    const c = feed.cards[0] as unknown as FeedCard;
    const r = memeCardToRow(c);
    expect(AssetRowSchema.parse(r)).toBeTruthy();
    expect(r).toMatchObject({
      id: c.mint,
      assetClass: "meme",
      solanaMint: c.mint,
      solanaLiquidityUsd: c.liquidityUsd,
      poolAddress: c.poolAddress,
      rwa: null,
    });
    expect(r.score?.kind).toBe("safety");
  });
});
