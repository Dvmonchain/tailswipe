import { z } from "zod";
import { errorResponse, handleError, parseQuery, rateLimit } from "@/lib/api/http";
import { trackSoon } from "@/lib/analytics";
import { getCache } from "@/lib/cache";
import { jupOrder } from "@/lib/jupiter/client";
import { getRates } from "@/lib/rates";
import { SolanaAddressSchema } from "@/lib/solana/address";
import { MAX_BUY_TOLERANCE, MAX_BUY_USD, SOL_MINT, USDC_MINT } from "@/lib/swap/constants";
import { friendlyOrderError, SIM_PROBLEM } from "@/lib/swap/errors";
import { BUY_REASON, classifySimulation, parseMintFacts } from "@/lib/rwa/buyStatus";
import { getMintAccount, simulateTransaction } from "@/lib/solana/rpc";
import { inputUsdValue } from "@/lib/swap/plan";
import type { JupOrder, SwapOrder } from "@/lib/swap/types";

const Query = z
  .object({
    // Tailswipe only buys: pay with SOL or USDC.
    inputMint: z.enum([SOL_MINT, USDC_MINT]),
    outputMint: SolanaAddressSchema,
    amount: z.string().regex(/^[1-9]\d{0,15}$/, "must be a positive integer in base units"),
    taker: SolanaAddressSchema.optional(),
    slippageBps: z.coerce.number().int().min(0).max(5000).optional(),
    // Tokenized assets: also test-run the transaction on Solana with this wallet (nothing is sent).
    simulate: z.enum(["1", "0"]).optional(),
  })
  .refine((q) => q.inputMint !== q.outputMint, {
    message: "outputMint must differ from inputMint",
    path: ["outputMint"],
  });

function toClient(o: JupOrder): SwapOrder {
  const failed = typeof o.errorCode === "number" && o.errorCode !== 0;
  return {
    requestId: o.requestId,
    transaction: o.transaction ? o.transaction : null,
    inAmount: o.inAmount,
    outAmount: o.outAmount,
    inUsdValue: o.inUsdValue ?? null,
    outUsdValue: o.outUsdValue ?? null,
    priceImpactPct: o.priceImpact ?? null,
    slippageBps: o.slippageBps ?? null,
    feeBps: o.feeBps ?? null,
    router: o.router ?? null,
    gasless: o.gasless ?? false,
    lastValidBlockHeight: o.lastValidBlockHeight == null ? null : String(o.lastValidBlockHeight),
    problem: failed
      ? { code: o.errorCode!, message: friendlyOrderError(o.router, o.errorCode!) }
      : o.transaction === ""
        ? { code: -1, message: friendlyOrderError(o.router, -1) }
        : null,
  };
}

/**
 * Test-runs the wallet's own transaction (simulateTransaction, sigVerify off, fresh blockhash) and
 * maps a failure to plain English. If the RPC can't answer, the buy isn't blocked: the wallet and
 * Jupiter /execute still check everything.
 */
async function simulateForWallet(
  tx: string,
  mint: string,
): Promise<Pick<SwapOrder, "problem" | "simulated">> {
  try {
    const [sim, account] = await Promise.all([
      simulateTransaction(tx),
      getMintAccount(mint).catch(() => null),
    ]);
    const v = classifySimulation(
      { err: sim.err, logs: sim.logs },
      parseMintFacts(account, Math.floor(Date.now() / 1000)),
    );
    if (v.kind === "ok") return { simulated: true, problem: null };
    console.info(`[buy-check] wallet simulation ${mint} ${v.kind}: ${v.raw}`);
    if (v.kind === "restricted") {
      return {
        simulated: false,
        problem: { code: SIM_PROBLEM.restricted, message: `Issuer restricted: ${BUY_REASON[v.reason]}` },
      };
    }
    if (v.kind === "unfunded") {
      return {
        simulated: false,
        problem: {
          code: SIM_PROBLEM.unfunded,
          message: "Your wallet doesn't have enough balance for this buy (including a little SOL for fees).",
        },
      };
    }
    return {
      simulated: false,
      problem: {
        code: SIM_PROBLEM.failed,
        message: "A test run of this buy failed on Solana. Nothing was spent. Try again in a minute.",
      },
    };
  } catch {
    return { simulated: false, problem: null };
  }
}

/**
 * GET /api/swap/order — proxies Jupiter /order.
 * Without `taker` it is a price quote (no transaction). With `taker` Jupiter
 * returns an unsigned transaction for the user's wallet to sign.
 */
export async function GET(req: Request) {
  const limited = rateLimit(req, "swap-order", 30);
  if (limited) return limited;
  const q = parseQuery(req.url, Query);
  if (!q.ok) return q.response;
  const { inputMint, outputMint, amount, taker, slippageBps, simulate } = q.data;

  try {
    // Server-side cap: never build a swap worth more than MAX_BUY_USD.
    const sol = inputMint === SOL_MINT ? (await getRates()).sol.priceUsd : 0;
    const usd = inputUsdValue(inputMint, BigInt(amount), sol);
    if (usd === null || usd > MAX_BUY_USD * MAX_BUY_TOLERANCE) {
      return errorResponse(400, "BAD_REQUEST", `Buys are capped at $${MAX_BUY_USD}.`);
    }

    // Quotes (no taker) are shared briefly to stay inside Jupiter's keyless limit.
    const cacheKey = taker ? null : `jup:quote:${inputMint}:${outputMint}:${amount}:${slippageBps ?? "auto"}`;
    if (cacheKey) {
      const hit = await getCache().get<SwapOrder>(cacheKey);
      if (hit) return Response.json(hit, { headers: { "cache-control": "no-store" } });
    }
    if (!taker) trackSoon("quote");
    const order = toClient(await jupOrder({ inputMint, outputMint, amount, taker, slippageBps }));
    if (simulate === "1" && taker && order.transaction && !order.problem) {
      Object.assign(order, await simulateForWallet(order.transaction, outputMint));
    }
    if (cacheKey) await getCache().set(cacheKey, order, 8);
    return Response.json(order, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return handleError(e);
  }
}
