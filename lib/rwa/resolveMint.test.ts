import { describe, expect, it } from "vitest";
import { knownMintCount, resolveMintFrom, type UniverseLike } from "./resolveMint";

const TSLAX = "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB";
const SPY = "SPYBo66VJPFjh1pXMb9Le53kDYWTK1zzYVDeVRWtsbi";
const USO = "USNv3NkKA27Dh4nsHJDPhW4VoEcTQmjoZyJt2dqdwFu";
const XAUT0 = "AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

const empty: UniverseLike = { partial: false, assets: [] };
const partial: UniverseLike = { partial: true, assets: [] };

describe("resolveMintFrom", () => {
  // Cold server (null), a partial build, and a complete index that lacks them all agree.
  for (const [label, u] of [
    ["cold server", null],
    ["partial index", partial],
    ["complete index", empty],
  ] as const) {
    it(`TSLAx, SPY, USO and XAUT0 resolve as RWAs (${label})`, () => {
      expect(resolveMintFrom(TSLAX, u)).toMatchObject({
        kind: "rwa",
        id: "tesla-xstock",
        assetClass: "stock",
      });
      expect(resolveMintFrom(SPY, u)).toMatchObject({ kind: "rwa", assetClass: "etf", symbol: "SPY" });
      expect(resolveMintFrom(USO, u)).toMatchObject({
        kind: "rwa",
        id: "united-states-oil-fund-lp-backpack-securities",
        assetClass: "etf",
      });
      expect(resolveMintFrom(XAUT0, u)).toMatchObject({
        kind: "rwa",
        id: "tether-gold-tokens",
        assetClass: "commodity",
      });
    });

    it(`BONK resolves as a meme (${label})`, () => {
      expect(resolveMintFrom(BONK, u)).toEqual({ kind: "meme" });
    });
  }

  it("prefers the live index", () => {
    const u: UniverseLike = {
      partial: false,
      assets: [
        {
          id: "new-etf-xstock",
          solanaMint: "NewMint1111111111111111111111111111111111",
          assetClass: "etf",
          symbol: "NEWX",
        },
      ],
    };
    expect(resolveMintFrom("NewMint1111111111111111111111111111111111", u)).toMatchObject({
      kind: "rwa",
      id: "new-etf-xstock",
      source: "universe",
    });
  });

  it("waits for the index on an unknown Ondo-style address, but not once it is complete", () => {
    const m = "Abc123456789012345678901234567890123ondo";
    expect(resolveMintFrom(m, null)).toEqual({ kind: "rwa_pending" });
    expect(resolveMintFrom(m, partial)).toEqual({ kind: "rwa_pending" });
    expect(resolveMintFrom(m, empty)).toEqual({ kind: "meme" });
  });

  it("ships a snapshot of the whole Solana RWA index", () => {
    expect(knownMintCount()).toBeGreaterThan(1000);
  });
});
