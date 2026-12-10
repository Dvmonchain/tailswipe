import { describe, expect, it } from "vitest";
import { displayName } from "./displayName";

describe("displayName", () => {
  it.each([
    [
      "State Street SPDR S&P 500 ETF Trust (Backpack Securities)",
      "Backpack Securities",
      "State Street SPDR S&P 500 ETF Trust",
    ],
    ["United States Oil Fund, LP (Backpack Securities)", "Backpack Securities", "United States Oil Fund, LP"],
    ["United States Oil Fund, LP - Backpack Securities", "Backpack Securities", "United States Oil Fund, LP"],
    ["Tesla xStock", "xStocks", "Tesla"],
    [
      "SPDR S&P Oil & Gas Exploration & Production ETF xStock",
      "xStocks",
      "SPDR S&P Oil & Gas Exploration & Production ETF",
    ],
    ["NVIDIA (Ondo Tokenized Stock)", "Ondo Finance", "NVIDIA"],
    [
      "iShares Euro High Yield Corporate Bond USD Hedged ETF (Ondo Tokenized)",
      "Ondo Finance",
      "iShares Euro High Yield Corporate Bond USD Hedged ETF",
    ],
    ["Tesla (Securitize Tokenized Stock)", "Securitize", "Tesla"],
    ["OpenAI (Republic Pre-IPO)", "Republic", "OpenAI"],
    ["SpaceX (Tessera Pre-IPO)", "Tessera Tokenized Pre-IPO Assets", "SpaceX"],
    ["Anthropic PreStocks", "PreStocks", "Anthropic"],
  ])("%s → %s", (name, issuer, want) => {
    expect(displayName(name, issuer)).toBe(want);
  });

  it("keeps names whose suffix is not the issuer", () => {
    expect(displayName("Knowledge Atlas Technology (Zhipu)", null)).toBe(
      "Knowledge Atlas Technology (Zhipu)",
    );
    expect(displayName("Alphabet (Class A)", "xStocks")).toBe("Alphabet (Class A)");
    expect(displayName("Tether Gold Tokens", "Tether")).toBe("Tether Gold Tokens");
    expect(displayName("PAX Gold", "Paxos Global")).toBe("PAX Gold");
    expect(displayName("Digital Gold", "MKS PAMP")).toBe("Digital Gold");
  });

  it("never strips to nothing", () => {
    expect(displayName("xStock", "xStocks")).toBe("xStock");
  });
});
