import { LAMPORTS_PER_SOL } from "@/lib/currency";
import {
  PAY_MINT,
  SOL_MINT,
  SOL_RESERVE_LAMPORTS,
  USDC_DECIMALS,
  USDC_MINT,
  type PayToken,
} from "./constants";

export interface Balances {
  lamports: number;
  usdcUnits: number;
}

export type BuyProblem =
  | { kind: "BAD_AMOUNT" }
  | { kind: "NO_PRICE" }
  | { kind: "INSUFFICIENT_SOL"; needLamports: number; haveLamports: number }
  | { kind: "INSUFFICIENT_USDC"; needUnits: number; haveUnits: number };

export interface BuyPlan {
  inputMint: string;
  /** Input amount in base units (lamports or USDC micro-units), as Jupiter wants it. */
  amount: string;
  problem: BuyProblem | null;
}

/**
 * Turns "buy $X of token, paying with SOL or USDC" into a Jupiter input amount and
 * checks the wallet can cover it (plus a SOL reserve for rent and fees).
 * Balances are optional: before connecting we still plan, just without checks.
 */
export function planBuy(args: {
  amountUsd: number;
  pay: PayToken;
  solPriceUsd: number | null | undefined;
  balances: Balances | null;
}): BuyPlan {
  const { amountUsd, pay, solPriceUsd, balances } = args;
  const inputMint = PAY_MINT[pay];
  // Limits (minimum, red-token cap, balance, liquidity) are checked in lib/swap/amount.ts and
  // shown to the user; planning only refuses amounts that aren't positive numbers.
  if (!(amountUsd > 0) || !Number.isFinite(amountUsd))
    return { inputMint, amount: "0", problem: { kind: "BAD_AMOUNT" } };

  if (pay === "USDC") {
    const units = Math.floor(amountUsd * 10 ** USDC_DECIMALS);
    if (balances && balances.usdcUnits < units) {
      return {
        inputMint,
        amount: String(units),
        problem: { kind: "INSUFFICIENT_USDC", needUnits: units, haveUnits: balances.usdcUnits },
      };
    }
    return { inputMint, amount: String(units), problem: null };
  }

  if (!solPriceUsd || !(solPriceUsd > 0)) return { inputMint, amount: "0", problem: { kind: "NO_PRICE" } };
  const lamports = Math.floor((amountUsd / solPriceUsd) * LAMPORTS_PER_SOL);
  if (lamports <= 0) return { inputMint, amount: "0", problem: { kind: "BAD_AMOUNT" } };
  const need = lamports + SOL_RESERVE_LAMPORTS;
  if (balances && balances.lamports < need) {
    return {
      inputMint,
      amount: String(lamports),
      problem: { kind: "INSUFFICIENT_SOL", needLamports: need, haveLamports: balances.lamports },
    };
  }
  return { inputMint, amount: String(lamports), problem: null };
}

/** USD value of a Jupiter input amount; used by the server to enforce the cap. */
export function inputUsdValue(inputMint: string, amount: bigint, solPriceUsd: number): number | null {
  if (inputMint === USDC_MINT) return Number(amount) / 10 ** USDC_DECIMALS;
  if (inputMint === SOL_MINT) return (Number(amount) / LAMPORTS_PER_SOL) * solPriceUsd;
  return null;
}
