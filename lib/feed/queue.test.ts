import { describe, expect, it } from "vitest";
import { mergeQueue } from "./queue";
import type { FeedCard } from "./types";

const card = (mint: string, level: "green" | "yellow" | "red" = "green", priceUsd = 1): FeedCard =>
  ({ mint, priceUsd, safety: { level } }) as unknown as FeedCard; // cast: tests only need these fields

const mints = (xs: FeedCard[]) => xs.map((c) => c.mint);

describe("mergeQueue", () => {
  it("appends new cards to an empty queue", () => {
    expect(mints(mergeQueue([], [card("a"), card("b")], new Set(), false))).toEqual(["a", "b"]);
  });

  it("keeps the current order when the server reorders", () => {
    const prev = [card("a"), card("b"), card("c")];
    const incoming = [card("c"), card("a"), card("b"), card("d")];
    expect(mints(mergeQueue(prev, incoming, new Set(), false))).toEqual(["a", "b", "c", "d"]);
  });

  it("refreshes data for queued cards", () => {
    const out = mergeQueue([card("a", "green", 1)], [card("a", "green", 2)], new Set(), false);
    expect(out[0]?.priceUsd).toBe(2);
  });

  it("keeps a queued card that dropped out of the latest data", () => {
    expect(mints(mergeQueue([card("a")], [card("b")], new Set(), false))).toEqual(["a", "b"]);
  });

  it("removes seen cards", () => {
    expect(mints(mergeQueue([card("a"), card("b")], [card("c")], new Set(["a"]), false))).toEqual(["b", "c"]);
  });

  it("hides cards that turned red unless risky tokens are shown", () => {
    const prev = [card("a"), card("b")];
    const incoming = [card("a", "red"), card("b")];
    expect(mints(mergeQueue(prev, incoming, new Set(), false))).toEqual(["b"]);
    expect(mints(mergeQueue(prev, incoming, new Set(), true))).toEqual(["a", "b"]);
  });

  it("dedupes repeated mints", () => {
    expect(mints(mergeQueue([card("a")], [card("a"), card("a")], new Set(), false))).toEqual(["a"]);
  });
});
