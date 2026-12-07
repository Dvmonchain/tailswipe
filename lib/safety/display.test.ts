import { describe, expect, it } from "vitest";
import { cardReasons, type ToneReason } from "./display";

const r = (text: string, tone: ToneReason["tone"]): ToneReason => ({ text, tone });

describe("cardReasons", () => {
  it("always includes the first risk (the summary's main risk) next to a positive", () => {
    const out = cardReasons([
      r("Liquidity $1.1M — healthy", "good"),
      r("GeckoTerminal score 91/100 — strong", "good"),
      r("Pool is 18 hours old — very new", "warn"),
      r("Volume note", "info"),
    ]);
    expect(out.map((x) => x.text)).toEqual([
      "Pool is 18 hours old — very new",
      "Liquidity $1.1M — healthy",
      "GeckoTerminal score 91/100 — strong",
    ]);
  });

  it("mixes risks and positives instead of showing only one side", () => {
    const out = cardReasons([
      r("Honeypot", "bad"),
      r("Freeze authority active", "bad"),
      r("Mint authority active", "warn"),
      r("Top 10 wallets hold 20% — well spread", "good"),
    ]);
    expect(out.map((x) => x.tone)).toEqual(["bad", "good", "bad"]);
  });

  it("never shows info lines and respects max", () => {
    expect(cardReasons([r("a", "info"), r("b", "good")], 2)).toEqual([r("b", "good")]);
    expect(cardReasons([r("w1", "warn"), r("w2", "warn"), r("w3", "warn")], 2)).toHaveLength(2);
  });
});
