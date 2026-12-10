"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import type { FeedCard } from "@/lib/feed/types";
import { base64ToBytes, bytesToBase64 } from "@/lib/solana/base64";
import type { PayToken } from "@/lib/swap/constants";
import { isUserRejection } from "@/lib/swap/errors";
import type { BuyPlan } from "@/lib/swap/plan";
import type { SwapOrder, SwapResult } from "@/lib/swap/types";
import { ApiError, fetchJson } from "./api";
import { addSnipe } from "./snipes";
import { recordSwipe } from "./swipeStats";
import { useWalletShell } from "./wallet";

/**
 * Tokenized assets, wallet connected: build this wallet's transaction and test-run it on Solana
 * before the buy can be confirmed (issuer allowlists, KYC freezes, balance). Nothing is signed.
 */
export function useWalletCheck(
  outputMint: string | null,
  plan: BuyPlan,
  taker: string | null,
  enabled: boolean,
) {
  const ready = enabled && Boolean(outputMint) && Boolean(taker) && plan.amount !== "0" && !plan.problem;
  return useQuery({
    queryKey: ["walletCheck", plan.inputMint, outputMint, plan.amount, taker],
    queryFn: () =>
      fetchJson<SwapOrder>(
        `/api/swap/order?inputMint=${plan.inputMint}&outputMint=${outputMint}&amount=${plan.amount}&taker=${taker}&simulate=1`,
      ),
    enabled: ready,
    staleTime: 60_000,
    retry: (n, e) =>
      n < 1 && e instanceof ApiError && (e.isRateLimited || e.status === 502 || e.status === 504),
    retryDelay: 3_000,
  });
}

/** Live price preview (no wallet, no transaction). Refreshes every 20s to respect Jupiter's keyless limit. */
export function useQuote(outputMint: string | null, plan: BuyPlan, enabled: boolean) {
  const ready = enabled && Boolean(outputMint) && plan.amount !== "0" && plan.problem?.kind !== "BAD_AMOUNT";
  return useQuery({
    queryKey: ["quote", plan.inputMint, outputMint, plan.amount],
    queryFn: () =>
      fetchJson<SwapOrder>(
        `/api/swap/order?inputMint=${plan.inputMint}&outputMint=${outputMint}&amount=${plan.amount}`,
      ),
    enabled: ready,
    staleTime: 15_000,
    refetchInterval: 20_000,
    // Rate limits and brief Jupiter or network hiccups (502/504) get one more try.
    retry: (n, e) =>
      n < 2 && e instanceof ApiError && (e.isRateLimited || e.status === 502 || e.status === 504),
    retryDelay: 3_000,
  });
}

export type BuyStep =
  | { step: "idle" }
  | { step: "preparing" }
  | { step: "signing" }
  | { step: "sending" }
  | { step: "success"; signature: string; outAmount: string | null }
  | { step: "error"; message: string; signature?: string | null };

/**
 * The buy flow: fresh order for this wallet → wallet signs (user approves in the
 * wallet) → our server forwards to Jupiter /execute. No step runs without an
 * explicit tap; the wallet prompt is the final confirmation.
 */
export function useBuy() {
  const { address, signTransaction } = useWalletShell();
  const qc = useQueryClient();
  const [state, setState] = useState<BuyStep>({ step: "idle" });

  const reset = useCallback(() => setState({ step: "idle" }), []);

  const buy = useCallback(
    async (card: FeedCard, plan: BuyPlan, meta: { amountUsd: number; pay: PayToken }): Promise<BuyStep> => {
      const finish = (s: BuyStep) => {
        setState(s);
        return s;
      };
      if (!address || !signTransaction) {
        return finish({ step: "error", message: "Connect a wallet first." });
      }
      if (plan.problem) {
        return finish({ step: "error", message: "Not enough balance for this buy." });
      }
      const taker = address;
      try {
        setState({ step: "preparing" });
        const order = await fetchJson<SwapOrder>(
          `/api/swap/order?inputMint=${plan.inputMint}&outputMint=${card.mint}&amount=${plan.amount}&taker=${taker}${card.rwa ? "&simulate=1" : ""}${card.safety.level === "red" ? "&risk=red" : ""}`,
        );
        if (order.problem || !order.transaction) {
          return finish({
            step: "error",
            message: order.problem?.message ?? "Jupiter couldn't prepare this swap.",
          });
        }

        setState({ step: "signing" });
        let signed: Uint8Array;
        try {
          signed = await signTransaction(base64ToBytes(order.transaction));
        } catch (e) {
          return finish({
            step: "error",
            message: isUserRejection(e)
              ? "You cancelled in your wallet. Nothing was spent."
              : "Your wallet couldn't sign this swap.",
          });
        }

        setState({ step: "sending" });
        const result = await fetchJson<SwapResult>("/api/swap/execute", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            signedTransaction: bytesToBase64(signed),
            requestId: order.requestId,
            ...(order.lastValidBlockHeight ? { lastValidBlockHeight: order.lastValidBlockHeight } : {}),
          }),
        });

        void qc.invalidateQueries({ queryKey: ["balances"] });
        if (!result.ok || !result.signature) {
          return finish({
            step: "error",
            message: result.message ?? "The swap failed.",
            signature: result.signature,
          });
        }

        const outAmount = result.totalOutputAmount ?? order.outAmount;
        addSnipe({
          signature: result.signature,
          wallet: taker,
          mint: card.mint,
          poolAddress: card.poolAddress,
          symbol: card.symbol,
          name: card.name,
          imageUrl: card.imageUrl,
          decimals: card.decimals,
          costUsd: order.inUsdValue ?? meta.amountUsd,
          payToken: meta.pay,
          outAmount,
          priceUsdAtBuy: card.priceUsd,
          safetyLevel: card.safety.level,
          boughtAt: new Date().toISOString(),
        });
        recordSwipe("snipe", { level: card.safety.level, flagged: card.safety.flags.length > 0 });
        return finish({ step: "success", signature: result.signature, outAmount });
      } catch (e) {
        return finish({
          step: "error",
          message:
            e instanceof ApiError ? e.message : "Something went wrong. Check your wallet before retrying.",
        });
      }
    },
    [address, signTransaction, qc],
  );

  return { state, buy, reset, connected: Boolean(address) };
}
