import { describe, expect, it } from "vitest";
import { hashItems, mergeWatchlists, watchHref, type WatchItem } from "./types";

const w = (mint: string, savedAt: string, o: Partial<WatchItem> = {}): WatchItem => ({
  mint,
  poolAddress: "",
  symbol: mint.toUpperCase(),
  name: mint,
  imageUrl: null,
  priceUsdAtSave: 1,
  level: "green",
  score: 90,
  savedAt,
  ...o,
});

describe("watchlist", () => {
  it("merges by mint, newest save wins, newest first", () => {
    const a = [w("x", "2026-12-01T00:00:00Z", { score: 10 }), w("y", "2026-12-02T00:00:00Z")];
    const b = [w("x", "2026-12-05T00:00:00Z", { score: 99 }), w("z", "2026-12-03T00:00:00Z")];
    const m = mergeWatchlists(a, b);
    expect(m.map((i) => i.mint)).toEqual(["x", "z", "y"]);
    expect(m[0]!.score).toBe(99);
  });

  it("links tokenized assets to /asset and memes to /token", () => {
    expect(watchHref({ mint: "M", poolAddress: "P" })).toBe("/token/M?pool=P");
    expect(watchHref({ mint: "M", poolAddress: "", assetId: "tesla-xstock" })).toBe("/asset/tesla-xstock");
  });

  it("hashes the list deterministically", async () => {
    const items = [w("x", "2026-12-01T00:00:00Z")];
    expect(await hashItems(items)).toBe(await hashItems(items));
    expect(await hashItems(items)).not.toBe(await hashItems([]));
  });
});
