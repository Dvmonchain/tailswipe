import { z } from "zod";
import { trackSoon } from "@/lib/analytics";
import { rateLimit } from "@/lib/api/http";
import { buildActionGet } from "@/lib/blinks/action";
import { actionError, actionJson, actionOptions, type ActionPostResponse } from "@/lib/blinks/spec";
import { BLINK_SLIPPAGE_BPS, BlinkBuildError, buildBlinkSwap } from "@/lib/blinks/transaction";
import { CoinGeckoError } from "@/lib/coingecko/client";
import { lamportsToSol } from "@/lib/currency";
import { JupiterError } from "@/lib/jupiter/client";
import { getRates } from "@/lib/rates";
import { isSolanaAddress, SolanaAddressSchema } from "@/lib/solana/address";
import { getWalletBalances, RpcError } from "@/lib/solana/rpc";
import { BLINK_MAX_USD } from "@/lib/swap/constants";
import { planBuy } from "@/lib/swap/plan";
import { getTokenDetail, TokenNotFound } from "@/lib/token/detail";

/**
 * Solana Action (Blink) for buying one token with SOL (D31).
 * GET: the card (safety badge, summary, Buy $1/$5/$10/custom).
 * POST ?amount=USD {account}: an unsigned swap the wallet signs and sends.
 */
type Ctx = RouteContext<"/api/actions/buy/[mint]">;

const AmountSchema = z.coerce.number().min(1).max(BLINK_MAX_USD);
const BodySchema = z.object({ account: SolanaAddressSchema });

export const OPTIONS = actionOptions;

function upstreamError(e: unknown): Response {
  if (e instanceof TokenNotFound) return actionError(404, "NOT_FOUND", "Tailswipe couldn't find this token.");
  if (e instanceof BlinkBuildError) return actionError(422, "SWAP_FAILED", e.message);
  if (e instanceof JupiterError) {
    if (e.code === "RATE_LIMITED")
      return actionError(503, "UPSTREAM_RATE_LIMITED", "Jupiter is busy. Try again in a few seconds.");
    if (e.code === "BAD_REQUEST")
      return actionError(422, "NO_ROUTE", "Jupiter found no route for this token right now.");
    return actionError(502, "UPSTREAM_ERROR", "Jupiter didn't respond. Try again shortly.");
  }
  if (e instanceof CoinGeckoError)
    return actionError(503, "UPSTREAM_ERROR", "Market data is busy. Try again in a few seconds.");
  if (e instanceof RpcError)
    return actionError(502, "UPSTREAM_ERROR", "Couldn't reach Solana. Try again shortly.");
  console.error("blink error:", e instanceof Error ? e.message : "unknown");
  return actionError(500, "INTERNAL", "Something went wrong. Nothing was sent.");
}

export async function GET(req: Request, ctx: Ctx) {
  const limited = rateLimit(req, "blink-get", 60);
  if (limited) return actionError(429, "RATE_LIMITED", "Too many requests. Try again in a minute.");
  const { mint } = await ctx.params;
  if (!isSolanaAddress(mint)) return actionError(400, "BAD_REQUEST", "That isn't a valid token address.");
  try {
    const { card } = await getTokenDetail(mint, null);
    trackSoon("blink_view");
    return actionJson(buildActionGet(card, new URL(req.url).origin), 200, {
      "Cache-Control": "public, max-age=60",
    });
  } catch (e) {
    return upstreamError(e);
  }
}

export async function POST(req: Request, ctx: Ctx) {
  const limited = rateLimit(req, "blink-tx", 10);
  if (limited) return actionError(429, "RATE_LIMITED", "Too many requests. Try again in a minute.");
  const { mint } = await ctx.params;
  if (!isSolanaAddress(mint)) return actionError(400, "BAD_REQUEST", "That isn't a valid token address.");
  const amount = AmountSchema.safeParse(new URL(req.url).searchParams.get("amount"));
  if (!amount.success)
    return actionError(400, "BAD_REQUEST", `Choose an amount between $1 and $${BLINK_MAX_USD}.`);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return actionError(400, "BAD_REQUEST", "Missing wallet account.");
  }
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) return actionError(400, "BAD_REQUEST", "That isn't a valid wallet address.");
  const { account } = parsed.data;
  const amountUsd = amount.data;

  try {
    // Re-check safety at buy time: the score may have changed since the Blink was posted.
    const [{ card }, rates, balances] = await Promise.all([
      getTokenDetail(mint, null),
      getRates(),
      getWalletBalances(account),
    ]);
    if (card.safety.level === "red") {
      return actionError(403, "HIGH_RISK", "High risk: Tailswipe doesn't offer quick buys on this token.");
    }

    const plan = planBuy({ amountUsd, pay: "SOL", solPriceUsd: rates.sol.priceUsd, balances });
    if (plan.problem?.kind === "INSUFFICIENT_SOL") {
      const need = lamportsToSol(plan.problem.needLamports).toFixed(4);
      return actionError(
        422,
        "INSUFFICIENT_SOL",
        `Not enough SOL: this buy needs about ${need} SOL including fees. Add SOL and try again.`,
      );
    }
    if (plan.problem)
      return actionError(503, "NO_PRICE", "SOL price is unavailable right now. Try again shortly.");

    const swap = await buildBlinkSwap({ account, outputMint: mint, lamports: plan.amount });
    trackSoon("blink_tx");
    const sol = lamportsToSol(Number(swap.inAmount)).toFixed(4);
    const response: ActionPostResponse = {
      type: "transaction",
      transaction: swap.transaction,
      message: `Buying ≈$${amountUsd} of ${card.symbol} with ${sol} SOL via Jupiter (max ${BLINK_SLIPPAGE_BPS / 100}% slippage). Check the details in your wallet before approving.`,
      links: {
        next: {
          type: "inline",
          action: {
            type: "completed",
            icon: `${new URL(req.url).origin}/api/actions/image/${mint}`,
            title: `You sniped ${card.symbol}!`,
            description: "Swipe more long-tail tokens on Tailswipe.",
            label: "Done",
          },
        },
      },
    };
    return actionJson(response);
  } catch (e) {
    return upstreamError(e);
  }
}
