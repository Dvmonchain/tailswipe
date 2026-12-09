import { z } from "zod";

/**
 * Can someone actually buy this tokenized asset on Solana for $1? Pure helpers: no network.
 *
 * - "buyable": Jupiter routes a $1 USDC buy AND that exact transaction passes a Solana simulation
 *   (simulateTransaction, sigVerify off, fresh blockhash) with a funded test wallet as the buyer.
 * - "restricted": the issuer blocks it: a Token-2022 transfer hook, accounts frozen by default
 *   (KYC), an allowlist, or paused transfers.
 * - "no_liquidity": no Jupiter route for $1.
 * - "not_on_solana": no Solana mint (Analyst only, "View only").
 * - "checking": not tested yet (queued). Never buyable until tested: the buy sheet re-checks live.
 *
 * SOL is a second way to pay, not a condition: Jupiter refuses SOL for every Ondo token
 * ("Only USDC is available for swapping with Ondo tokens") although USDC buys simulate fine, so
 * requiring both would hide ~300 buyable assets. `payWith` records which ones work.
 */
export const BUY_STATUSES = ["buyable", "restricted", "no_liquidity", "not_on_solana", "checking"] as const;
export const BuyStatusSchema = z.enum(BUY_STATUSES);
export type BuyStatus = z.infer<typeof BuyStatusSchema>;

export const PayWithSchema = z.array(z.enum(["USDC", "SOL"]));

/** Facts about the mint account itself (Token-2022 extensions), read with getAccountInfo jsonParsed. */
export interface MintFacts {
  program: "spl-token" | "token-2022" | "unknown";
  decimals: number | null;
  /** DefaultAccountState = frozen: every new holder starts frozen until the issuer approves (KYC). */
  frozenByDefault: boolean;
  /** TransferHook program, when one is set (null programId = hook slot present but unused). */
  hookProgram: string | null;
  paused: boolean;
  /** ScaledUiAmount multiplier in force now (xStocks: dividends/splits scale balances). 1 when absent. */
  uiMultiplier: number;
  /** Token-2022 transfer fee in basis points (e.g. PreStocks 100 = 1%). 0 when absent. */
  transferFeeBps: number;
}

export const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

const Ext = z
  .object({ extension: z.string(), state: z.record(z.string(), z.unknown()).optional() })
  .passthrough();
const MintAccount = z
  .object({
    owner: z.string(),
    data: z.object({
      parsed: z.object({
        info: z
          .object({ decimals: z.number().optional(), extensions: z.array(Ext).optional() })
          .passthrough(),
      }),
    }),
  })
  .passthrough();

const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN);

/** Mint account (jsonParsed) → facts. `nowSec` decides whether a scheduled new multiplier is in force. */
export function parseMintFacts(account: unknown, nowSec: number): MintFacts | null {
  const p = MintAccount.safeParse(account);
  if (!p.success) return null;
  const info = p.data.data.parsed.info;
  const ext = new Map((info.extensions ?? []).map((e) => [e.extension, e.state ?? {}]));
  const das = ext.get("defaultAccountState");
  const hook = ext.get("transferHook");
  const pause = ext.get("pausableConfig");
  const scaled = ext.get("scaledUiAmountConfig");
  const fee = ext.get("transferFeeConfig");

  let uiMultiplier = 1;
  if (scaled) {
    const ts = num(scaled.newMultiplierEffectiveTimestamp);
    const next = num(scaled.newMultiplier);
    const cur = num(scaled.multiplier);
    const m = ts > 0 && nowSec >= ts && Number.isFinite(next) ? next : cur;
    if (Number.isFinite(m) && m > 0) uiMultiplier = m;
  }
  let transferFeeBps = 0;
  if (fee) {
    const newer = fee.newerTransferFee as { transferFeeBasisPoints?: unknown } | undefined;
    const bps = num(newer?.transferFeeBasisPoints);
    if (Number.isFinite(bps)) transferFeeBps = bps;
  }
  return {
    program:
      p.data.owner === TOKEN_2022_PROGRAM
        ? "token-2022"
        : p.data.owner === TOKEN_PROGRAM
          ? "spl-token"
          : "unknown",
    decimals: info.decimals ?? null,
    frozenByDefault: das?.accountState === "frozen",
    hookProgram: typeof hook?.programId === "string" && hook.programId ? hook.programId : null,
    paused: pause?.paused === true,
    uiMultiplier,
    transferFeeBps,
  };
}

/** What a failed check means, in words a non-trader understands. Codes are logged and stored. */
export const BUY_REASON = {
  ok: "A $1 test buy passed on Solana.",
  ok_unsimulated: "Jupiter has a $1 route.",
  account_frozen: "The issuer freezes new holders until they pass its checks (KYC).",
  transfer_hook: "The issuer's transfer rules (a Token-2022 transfer hook) blocked a test buy.",
  not_allowed: "Only wallets on the issuer's approved list can hold this token.",
  paused: "The issuer has paused transfers of this token.",
  no_route: "Jupiter has no route for a $1 buy right now.",
  sim_failed: "A $1 test buy failed on Solana.",
  market_closed: "Jupiter only fills this during US market hours.",
  not_on_solana: "Not issued on Solana.",
  checking: "Checking whether this can be bought on Solana…",
} as const;
export type BuyReason = keyof typeof BUY_REASON;

export type SimVerdict =
  | { kind: "ok" }
  /** The issuer blocks the buyer: restricted. */
  | { kind: "restricted"; reason: "account_frozen" | "transfer_hook" | "not_allowed" | "paused"; raw: string }
  /** The test wallet lacked funds: says nothing about the token (inconclusive). */
  | { kind: "unfunded"; raw: string }
  /** Anything else (slippage, stale route, program error): not buyable right now. */
  | { kind: "failed"; raw: string };

const TOKEN_PROGRAMS = new Set([TOKEN_PROGRAM, TOKEN_2022_PROGRAM]);
/** Token program error 17 (0x11) = AccountFrozen; 1 (0x1) = InsufficientFunds (spl-token TokenError). */
const FAILED_LINE = /^Program (\w+) failed: (.*)$/;

/**
 * Simulation result → verdict. Order matters: the issuer's own rules are checked before generic
 * failures, and an empty wallet is never mistaken for a restriction.
 */
export function classifySimulation(
  sim: { err: unknown; logs: readonly string[] },
  facts: Pick<MintFacts, "hookProgram" | "paused" | "frozenByDefault"> | null,
): SimVerdict {
  if (sim.err == null) return { kind: "ok" };
  const logs = sim.logs.join("\n");
  const failed = sim.logs.map((l) => FAILED_LINE.exec(l)).find(Boolean) ?? null;
  const failedProgram = failed?.[1] ?? null;
  const failedMsg = failed?.[2] ?? "";
  const raw = `${JSON.stringify(sim.err)}${failed ? ` | ${failed[0]}` : ""}`.slice(0, 300);
  const tokenFailed = failedProgram !== null && TOKEN_PROGRAMS.has(failedProgram);

  if (/account is frozen/i.test(logs) || (tokenFailed && /custom program error: 0x11$/.test(failedMsg))) {
    return { kind: "restricted", reason: "account_frozen", raw };
  }
  if (/paused/i.test(logs) && (facts?.paused || tokenFailed)) {
    return { kind: "restricted", reason: "paused", raw };
  }
  if (
    /(not (on )?(the )?(allow|white)[ -]?list|not (whitelisted|allowlisted)|owner not allowed|not allowed|kyc|unauthori[sz]ed|not authori[sz]ed|permission denied)/i.test(
      logs,
    )
  ) {
    return { kind: "restricted", reason: "not_allowed", raw };
  }
  if (
    (facts?.hookProgram && failedProgram === facts.hookProgram) ||
    /transfer[ _-]?hook|ExtraAccountMeta/i.test(failedMsg)
  ) {
    return { kind: "restricted", reason: "transfer_hook", raw };
  }
  if (
    /insufficient (funds|lamports)/i.test(logs) ||
    (tokenFailed && /custom program error: 0x1$/.test(failedMsg)) ||
    JSON.stringify(sim.err).includes("InsufficientFundsForRent") ||
    JSON.stringify(sim.err).includes("InsufficientFundsForFee")
  ) {
    return { kind: "unfunded", raw };
  }
  return { kind: "failed", raw };
}

/** A Jupiter /order answer (or its 400 message) → what it says about the route. */
export type OrderVerdict =
  | { kind: "route"; tx: string | null; router: string | null; unfundedTaker: boolean }
  | { kind: "no_route"; raw: string }
  | { kind: "market_closed"; raw: string }
  | { kind: "pay_token_refused"; raw: string }
  /** e.g. "Ondo swaps have a minimum size of $1 USD": a route exists, the amount is just under it. */
  | { kind: "min_size"; raw: string };

export function classifyOrder(
  res:
    | {
        ok: true;
        outAmount: string;
        transaction?: string | null;
        router?: string | null;
        error?: string | null;
        errorCode?: number | null;
      }
    | { ok: false; message: string },
): OrderVerdict {
  if (!res.ok) {
    if (/market hours/i.test(res.message)) return { kind: "market_closed", raw: res.message };
    if (/minimum size/i.test(res.message)) return { kind: "min_size", raw: res.message };
    // e.g. "Only USDC is available for swapping with Ondo tokens": a route exists, not with this coin.
    if (/only \w+ is available/i.test(res.message)) return { kind: "pay_token_refused", raw: res.message };
    return { kind: "no_route", raw: res.message };
  }
  if (!(Number(res.outAmount) > 0)) return { kind: "no_route", raw: res.error ?? "outAmount 0" };
  const unfunded = /insufficient funds/i.test(res.error ?? "");
  return {
    kind: "route",
    tx: res.transaction ? res.transaction : null,
    router: res.router ?? null,
    unfundedTaker: unfunded,
  };
}

export interface BuyCheck {
  status: Exclude<BuyStatus, "not_on_solana" | "checking">;
  reason: BuyReason;
  /** Raw failure text for logs and docs (never shown as-is). */
  raw: string | null;
  /** True when the $1 USDC transaction passed simulation (false = route only, e.g. market closed). */
  simulated: boolean;
  marketClosed: boolean;
  via: "rfq" | "pool" | null;
  payWith: ("USDC" | "SOL")[];
  uiMultiplier: number;
  transferFeeBps: number;
  /** From the mint account itself: the fallback when CoinGecko has no decimals for the token. */
  decimals: number | null;
}

/**
 * Combines the three steps into one status. Pure, so every branch is unit-tested from real samples.
 * - usdc: the USDC /order verdict; sim: simulation of its transaction (null = not simulated).
 * - sol: the SOL /order verdict (null = not asked).
 */
export function decideBuyStatus(input: {
  facts: MintFacts | null;
  usdc: OrderVerdict;
  sim: SimVerdict | null;
  sol: OrderVerdict | null;
}): BuyCheck {
  const { facts, usdc, sim, sol } = input;
  const base = {
    uiMultiplier: facts?.uiMultiplier ?? 1,
    transferFeeBps: facts?.transferFeeBps ?? 0,
    decimals: facts?.decimals ?? null,
    marketClosed: false,
    simulated: false,
    raw: null as string | null,
  };
  const via = usdc.kind === "route" ? (usdc.router === "jupiterz" ? "rfq" : "pool") : null;
  const payWith: ("USDC" | "SOL")[] = [];
  if (usdc.kind === "route" || usdc.kind === "market_closed") payWith.push("USDC");
  if (sol?.kind === "route" || sol?.kind === "market_closed") payWith.push("SOL");

  if (facts?.paused) return { ...base, status: "restricted", reason: "paused", via, payWith: [] };
  if (usdc.kind === "no_route" || usdc.kind === "pay_token_refused" || usdc.kind === "min_size") {
    // No market, and new holders start frozen: the reason there's no market is the issuer's KYC gate.
    if (facts?.frozenByDefault)
      return { ...base, status: "restricted", reason: "account_frozen", raw: usdc.raw, via, payWith: [] };
    return { ...base, status: "no_liquidity", reason: "no_route", raw: usdc.raw, via, payWith: [] };
  }
  if (usdc.kind === "market_closed") {
    // Jupiter only says "market hours" for tokens it fills during them: a route exists.
    return {
      ...base,
      status: "buyable",
      reason: "market_closed",
      raw: usdc.raw,
      marketClosed: true,
      via: "rfq",
      payWith,
    };
  }
  if (!sim || sim.kind === "unfunded") {
    // Couldn't test the transaction itself (test wallet empty or no transaction): route only.
    if (facts?.frozenByDefault)
      return { ...base, status: "restricted", reason: "account_frozen", via, payWith: [] };
    return { ...base, status: "buyable", reason: "ok_unsimulated", raw: sim?.raw ?? null, via, payWith };
  }
  if (sim.kind === "ok") return { ...base, status: "buyable", reason: "ok", simulated: true, via, payWith };
  if (sim.kind === "restricted")
    return { ...base, status: "restricted", reason: sim.reason, raw: sim.raw, via, payWith: [] };
  return { ...base, status: "no_liquidity", reason: "sim_failed", raw: sim.raw, via, payWith: [] };
}
