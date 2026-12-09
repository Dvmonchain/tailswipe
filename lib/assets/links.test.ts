import { describe, expect, it } from "vitest";
import { assetHref, tradableLabel } from "./links";

describe("screener links and labels", () => {
  it("routes memes to /token, RWAs to /asset, view-only RWAs by RWA id", () => {
    expect(assetHref({ id: "M", assetClass: "meme", solanaMint: "M", poolAddress: "P", rwa: null })).toBe(
      "/token/M?pool=P",
    );
    expect(assetHref({ id: "tesla-xstock", assetClass: "stock", solanaMint: "X", rwa: null })).toBe(
      "/asset/tesla-xstock",
    );
    const rwa = { rwaId: "nvidia" } as never;
    expect(assetHref({ id: "rwa:nvidia", assetClass: "stock", solanaMint: null, rwa })).toBe("/asset/nvidia");
  });
  it("labels tradability honestly", () => {
    expect(tradableLabel({ solanaMint: null, tradable: false, via: null }).text).toBe(
      "Not on Solana · view only",
    );
    expect(tradableLabel({ solanaMint: "X", tradable: true, via: "rfq" }).text).toBe("Jupiter · RFQ");
    expect(tradableLabel({ solanaMint: "X", tradable: "market_closed", via: null }).text).toBe(
      "Market hours",
    );
    expect(tradableLabel({ solanaMint: "X", tradable: false, via: null }).text).toBe("No route now");
  });
});
