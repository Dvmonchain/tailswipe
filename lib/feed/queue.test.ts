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

  it("Risky off: safer and caution only; a card that turned red leaves the queue", () => {
    const prev = [card("a"), card("b", "yellow")];
    const incoming = [card("a", "red"), card("b", "yellow")];
    expect(mints(mergeQueue(prev, incoming, new Set(), false))).toEqual(["b"]);
  });

  it("Risky on: high-risk only, never a green or yellow card (e.g. a Quality 94 stock)", () => {
    const incoming = [card("amc", "green"), card("r1", "red"), card("y", "yellow"), card("r2", "red")];
    expect(mints(mergeQueue([], incoming, new Set(), true))).toEqual(["r1", "r2"]);
  });

  it("dedupes repeated mints", () => {
    expect(mints(mergeQueue([card("a")], [card("a"), card("a")], new Set(), false))).toEqual(["a"]);
  });
});
