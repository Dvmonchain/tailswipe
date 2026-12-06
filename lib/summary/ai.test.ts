import { describe, expect, it } from "vitest";
import { acceptSummary } from "./ai";

describe("acceptSummary", () => {
  it("accepts neutral summaries and trims whitespace", () => {
    expect(acceptSummary("  BLEP is a day-old token with busy trading and thin liquidity.  ")).toBe(
      "BLEP is a day-old token with busy trading and thin liquidity.",
    );
  });
  it("rejects money amounts and currency names", () => {
    expect(acceptSummary("Liquidity is $20K and thin.")).toBeNull();
    expect(acceptSummary("About 20,000 USD in liquidity.")).toBeNull();
    expect(acceptSummary("Liquidity ₦30M.")).toBeNull();
  });
  it("rejects advice and hype", () => {
    expect(acceptSummary("You should buy this before it goes to the moon.")).toBeNull();
  });
  it("rejects overly long text and clamps to 40 words", () => {
    expect(acceptSummary(Array(50).fill("word").join(" "))).toBeNull();
    const out = acceptSummary(Array(43).fill("word").join(" "))!;
    expect(out.split(" ").length).toBeLessThanOrEqual(41);
  });
  it("allows percentages", () => {
    expect(acceptSummary("Up 120% today on heavy trading; main risk: very new pool.")).not.toBeNull();
  });
});
