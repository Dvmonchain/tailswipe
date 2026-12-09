import { describe, expect, it } from "vitest";
import { interleave } from "./mixed";
import type { FeedCard } from "./types";

const c = (mint: string) => ({ mint }) as FeedCard;

describe("interleave", () => {
  it("puts one RWA card after every 3 meme cards and appends leftovers", () => {
    const out = interleave(
      [c("m1"), c("m2"), c("m3"), c("m4"), c("m5"), c("m6")],
      [c("r1"), c("r2"), c("r3")],
    );
    expect(out.map((x) => x.mint)).toEqual(["m1", "m2", "m3", "r1", "m4", "m5", "m6", "r2", "r3"]);
  });
  it("works with an empty side", () => {
    expect(interleave([], [c("r1")]).map((x) => x.mint)).toEqual(["r1"]);
    expect(interleave([c("m1")], []).map((x) => x.mint)).toEqual(["m1"]);
  });
});
