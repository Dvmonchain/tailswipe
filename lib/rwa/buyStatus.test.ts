import { describe, expect, it } from "vitest";
import samples from "@/docs/samples/buy_check_samples.json";
import {
  BUY_REASON,
  classifyOrder,
  classifySimulation,
  decideBuyStatus,
  parseMintFacts,
  type MintFacts,
  type OrderVerdict,
} from "./buyStatus";
import { buyBlock, buyStatusCell, receiveLine, tokenFootnote, uiAmount } from "./buyUi";

// Real mainnet answers (8 Dec 2026): docs/samples/buy_check_samples.json.
const NOW = Date.parse("2026-12-08T12:00:00Z") / 1000;
const facts = (k: keyof typeof samples.mint_accounts) => parseMintFacts(samples.mint_accounts[k], NOW)!;
const sim = (k: keyof typeof samples.simulations) =>
  samples.simulations[k] as { err: unknown; logs: string[] };
const ROUTE: OrderVerdict = { kind: "route", tx: "AQ==", router: "metis", unfundedTaker: false };

describe("mint facts (Token-2022 extensions)", () => {
  it("reads xStocks: Token-2022, hook slot unused, not paused, multiplier 1", () => {
    expect(facts("TSLAX")).toEqual({
      program: "token-2022",
      decimals: 8,
      frozenByDefault: false,
      hookProgram: null,
      paused: false,
      uiMultiplier: 1,
      transferFeeBps: 0,
    });
  });
  it("reads plain SPL tokens (XAUT0) and transfer fees (PreStocks 1%, Tessera 0.2%)", () => {
    expect(facts("XAUT0").program).toBe("spl-token");
    expect(facts("POLY").transferFeeBps).toBe(100);
    expect(facts("TKALSHI").transferFeeBps).toBe(20);
  });
  it("applies a scheduled new multiplier only once it is in force", () => {
    const acct = structuredClone(samples.mint_accounts.TSLAX) as {
      data: { parsed: { info: { extensions: { extension: string; state: Record<string, unknown> }[] } } };
    };
    const ext = acct.data.parsed.info.extensions.find((e) => e.extension === "scaledUiAmountConfig")!;
    ext.state = { multiplier: "1", newMultiplier: "1.02", newMultiplierEffectiveTimestamp: NOW + 60 };
    expect(parseMintFacts(acct, NOW)!.uiMultiplier).toBe(1);
    expect(parseMintFacts(acct, NOW + 61)!.uiMultiplier).toBe(1.02);
  });
  it("flags frozen-by-default (KYC), a live hook program and paused mints", () => {
    const acct = structuredClone(samples.mint_accounts.TSLAX) as {
      data: { parsed: { info: { extensions: { extension: string; state: Record<string, unknown> }[] } } };
    };
    for (const e of acct.data.parsed.info.extensions) {
      if (e.extension === "defaultAccountState") e.state = { accountState: "frozen" };
      if (e.extension === "transferHook")
        e.state = { ...e.state, programId: "Hook111111111111111111111111111111111111111" };
      if (e.extension === "pausableConfig") e.state = { ...e.state, paused: true };
    }
    expect(parseMintFacts(acct, NOW)).toMatchObject({
      frozenByDefault: true,
      hookProgram: "Hook111111111111111111111111111111111111111",
      paused: true,
    });
  });
  it("returns null for something that isn't a parsed mint", () => {
    expect(parseMintFacts(null, NOW)).toBeNull();
    expect(parseMintFacts({ owner: "x", data: ["AAAA", "base64"] }, NOW)).toBeNull();
  });
});

describe("simulation → verdict (real samples)", () => {
  it("passing test buys are ok (pool route and RFQ market makers)", () => {
    expect(classifySimulation(sim("ok_TSLAX_usdc_buy"), facts("TSLAX"))).toEqual({ kind: "ok" });
    expect(classifySimulation(sim("ok_XAUT0_usdc_buy"), facts("XAUT0"))).toEqual({ kind: "ok" });
    expect(classifySimulation(sim("ok_TSLAON_rfq_buy"), facts("TSLAON"))).toEqual({ kind: "ok" });
  });
  it("Token-2022 'Account is frozen' (custom 0x11) is an issuer restriction", () => {
    const v = classifySimulation(sim("frozen_account_PAXG"), facts("PAXG"));
    expect(v).toMatchObject({ kind: "restricted", reason: "account_frozen" });
    expect(v.kind !== "ok" && v.raw).toContain("0x11");
  });
  it("0x11 is only 'frozen' when a token program raised it", () => {
    const other = {
      err: { InstructionError: [0, { Custom: 17 }] },
      logs: ["Program JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4 failed: custom program error: 0x11"],
    };
    expect(classifySimulation(other, null).kind).toBe("failed");
  });
  it("an empty wallet (insufficient funds, 0x1) is inconclusive, never 'restricted'", () => {
    expect(classifySimulation(sim("insufficient_funds_USDC"), null).kind).toBe("unfunded");
  });
  it("a failure inside the mint's own transfer-hook program is a restriction", () => {
    const f = { ...facts("TSLAX"), hookProgram: "Hook111111111111111111111111111111111111111" };
    const hookFail = {
      err: { InstructionError: [3, { Custom: 6000 }] },
      logs: [
        "Program TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb invoke [2]",
        "Program Hook111111111111111111111111111111111111111 invoke [3]",
        "Program Hook111111111111111111111111111111111111111 failed: custom program error: 0x1770",
      ],
    };
    expect(classifySimulation(hookFail, f)).toMatchObject({ kind: "restricted", reason: "transfer_hook" });
  });
  it("allowlist / KYC wording in logs is a restriction", () => {
    const s = {
      err: { InstructionError: [2, { Custom: 6001 }] },
      logs: ["Program log: Error: owner not allowed", "Program X failed: custom program error: 0x1771"],
    };
    expect(classifySimulation(s, null)).toMatchObject({ kind: "restricted", reason: "not_allowed" });
  });
  it("anything else (e.g. Jupiter slippage 0x1771) is a plain failure", () => {
    const s = {
      err: { InstructionError: [4, { Custom: 6001 }] },
      logs: ["Program JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4 failed: custom program error: 0x1771"],
    };
    expect(classifySimulation(s, facts("TSLAX")).kind).toBe("failed");
  });
});

describe("Jupiter /order → verdict (real samples)", () => {
  const o = samples.orders;
  it("a 200 with a transaction is a route; 'jupiterz' is RFQ", () => {
    expect(
      classifyOrder({
        ok: true,
        outAmount: o.TSLAX_usdc_200.outAmount,
        transaction: "AQ==",
        router: "metis",
      }),
    ).toMatchObject({ kind: "route", router: "metis" });
    expect(
      decideBuyStatus({
        facts: facts("TSLAON"),
        usdc: { ...ROUTE, router: o.TSLAON_usdc_200.router },
        sim: { kind: "ok" },
        sol: null,
      }).via,
    ).toBe("rfq");
  });
  it("Ondo refuses SOL: a pay-token refusal, not 'no route'", () => {
    expect(classifyOrder({ ok: false, message: o.TSLAON_sol_400.error })).toMatchObject({
      kind: "pay_token_refused",
    });
  });
  it("Ondo's $1 minimum is recognised (the check retries at $1.10)", () => {
    expect(classifyOrder({ ok: false, message: o.ACNON_usdc_400.error }).kind).toBe("min_size");
  });
  it("an empty test wallet gets a quote but no transaction", () => {
    const u = o.unfunded_taker_200;
    expect(
      classifyOrder({
        ok: true,
        outAmount: u.outAmount,
        transaction: null,
        router: u.router,
        error: u.error,
        errorCode: u.errorCode,
      }),
    ).toMatchObject({ kind: "route", unfundedTaker: true, tx: null });
  });
  it("market hours and generic 400s", () => {
    expect(
      classifyOrder({ ok: false, message: "Trading is not available outside of market hours" }).kind,
    ).toBe("market_closed");
    expect(classifyOrder({ ok: false, message: "No routes found" }).kind).toBe("no_route");
    expect(classifyOrder({ ok: true, outAmount: "0" }).kind).toBe("no_route");
  });
});

describe("decideBuyStatus", () => {
  const xs: MintFacts = parseMintFacts(samples.mint_accounts.TSLAX, NOW)!;
  it("buyable = route + passing simulation; SOL is recorded, not required (Ondo is USDC-only)", () => {
    const ondo = decideBuyStatus({
      facts: facts("TSLAON"),
      usdc: { ...ROUTE, router: "jupiterz" },
      sim: { kind: "ok" },
      sol: classifyOrder({ ok: false, message: samples.orders.TSLAON_sol_400.error }),
    });
    expect(ondo).toMatchObject({ status: "buyable", reason: "ok", simulated: true, payWith: ["USDC"] });
    const both = decideBuyStatus({ facts: xs, usdc: ROUTE, sim: { kind: "ok" }, sol: ROUTE });
    expect(both.payWith).toEqual(["USDC", "SOL"]);
  });
  it("restricted when the simulation hits the issuer's rules", () => {
    const v = classifySimulation(sim("frozen_account_PAXG"), facts("PAXG"));
    expect(decideBuyStatus({ facts: facts("PAXG"), usdc: ROUTE, sim: v, sol: ROUTE })).toMatchObject({
      status: "restricted",
      reason: "account_frozen",
      payWith: [],
    });
  });
  it("no route → no_liquidity, unless new holders start frozen (then it's the issuer's KYC gate)", () => {
    const none: OrderVerdict = { kind: "no_route", raw: "No routes found" };
    expect(decideBuyStatus({ facts: xs, usdc: none, sim: null, sol: null }).status).toBe("no_liquidity");
    expect(
      decideBuyStatus({ facts: { ...xs, frozenByDefault: true }, usdc: none, sim: null, sol: null }),
    ).toMatchObject({
      status: "restricted",
      reason: "account_frozen",
    });
  });
  it("paused mints are restricted whatever Jupiter says", () => {
    expect(
      decideBuyStatus({ facts: { ...xs, paused: true }, usdc: ROUTE, sim: { kind: "ok" }, sol: ROUTE })
        .status,
    ).toBe("restricted");
  });
  it("an unfunded test wallet can't prove a restriction: route-only buyable (re-checked soon)", () => {
    expect(
      decideBuyStatus({ facts: xs, usdc: ROUTE, sim: { kind: "unfunded", raw: "x" }, sol: null }),
    ).toMatchObject({
      status: "buyable",
      reason: "ok_unsimulated",
      simulated: false,
    });
  });
  it("an unexplained simulation failure isn't buyable now", () => {
    expect(
      decideBuyStatus({ facts: xs, usdc: ROUTE, sim: { kind: "failed", raw: "0x1771" }, sol: ROUTE }),
    ).toMatchObject({
      status: "no_liquidity",
      reason: "sim_failed",
    });
  });
  it("market closed keeps the route (buyable, closed) and carries the multiplier and fee", () => {
    const r = decideBuyStatus({
      facts: { ...xs, uiMultiplier: 1.5, transferFeeBps: 100 },
      usdc: { kind: "market_closed", raw: "market hours" },
      sim: null,
      sol: null,
    });
    expect(r).toMatchObject({
      status: "buyable",
      marketClosed: true,
      uiMultiplier: 1.5,
      transferFeeBps: 100,
    });
  });
  it("every reason has plain English", () => {
    for (const v of Object.values(BUY_REASON)) expect(v.length).toBeGreaterThan(10);
  });
});

describe("buy UI wording", () => {
  it("buttons: restricted and no market are blocked; buyable and checking aren't", () => {
    expect(
      buyBlock({
        buyStatus: "restricted",
        buyReason: "account_frozen",
        issuerSiteUrl: "https://xstocks.com/",
      }),
    ).toEqual({
      label: "Issuer restricted",
      reason: BUY_REASON.account_frozen,
      accessUrl: "https://xstocks.com/",
    });
    expect(buyBlock({ buyStatus: "no_liquidity", buyReason: "no_route", issuerSiteUrl: null })?.label).toBe(
      "No Solana market yet",
    );
    expect(buyBlock({ buyStatus: "buyable", buyReason: "ok", issuerSiteUrl: null })).toBeNull();
    expect(buyBlock({ buyStatus: "checking", buyReason: "checking", issuerSiteUrl: null })).toBeNull();
  });
  it("Analyst cells", () => {
    expect(
      ["buyable", "restricted", "no_liquidity", "not_on_solana"].map((s) => buyStatusCell(s as never).text),
    ).toEqual(["✓", "Restricted", "No market", "Not on Solana"]);
  });
  it("footnotes never call a commodity a share", () => {
    expect(tokenFootnote({ assetClass: "commodity", issuerName: "Tether", underlyingName: "Gold" })).toBe(
      "A token issued by Tether that tracks gold — not physical gold itself.",
    );
    expect(tokenFootnote({ assetClass: "stock", issuerName: "xStocks", underlyingName: "Tesla" })).toBe(
      "A token issued by xStocks that tracks Tesla shares — not the shares themselves.",
    );
    expect(
      tokenFootnote({ assetClass: "commodity", issuerName: "Paxos Global", underlyingName: "Gold" }),
    ).not.toMatch(/share/i);
    expect(
      tokenFootnote({
        assetClass: "pre_ipo",
        issuerName: "PreStocks",
        underlyingName: "Polymarket (Pre-IPO)",
      }),
    ).toBe(
      "A token issued by PreStocks that tracks Polymarket before its IPO — not shares in the company itself.",
    );
  });
  it("gold receive line: ounces only when the token is priced as one ounce", () => {
    const base = {
      symbol: "XAUT0",
      assetClass: "commodity" as const,
      underlying: "XAU",
      underlyingName: "Gold",
    };
    expect(
      receiveLine({ ...base, tokens: 0.00026, tokenPriceUsd: 3773.93, referencePriceUsd: 3762.03 }),
    ).toEqual({
      tokens: "≈ 0.00026 XAUT0",
      underlying: "≈ 0.00026 oz of gold",
    });
    expect(
      receiveLine({ ...base, tokens: 0.5, tokenPriceUsd: 120, referencePriceUsd: 3762 }).underlying,
    ).toBeNull();
  });
  it("Token-2022 scaled UI amounts", () => {
    expect(uiAmount("278058", 8)).toBeCloseTo(0.00278058);
    expect(uiAmount("278058", 8, 1.05)).toBeCloseTo(0.00291961);
  });
});
