/**
 * Plain-English messages for Jupiter error codes. Codes come from
 * developers.jup.ag/docs/api-reference/swap/order.md and execute.md.
 */

/** /order: HTTP 200 with transaction "" plus errorCode. Meaning depends on router. */
export function friendlyOrderError(router: string | null | undefined, code: number): string {
  if (router === "jupiterz") {
    if (code === 1) return "Your wallet doesn't have enough balance for this buy.";
    if (code === 2) return "Your wallet is missing a token account for this trade. Try paying with SOL.";
    return "This quote expired before it could be prepared. Try again.";
  }
  if (code === 1) return "Your wallet doesn't have enough balance for this buy.";
  if (code === 2) return "Not enough SOL to pay network fees. Add a little SOL and try again.";
  if (code === 3) return "This amount is too small. Try a slightly larger buy.";
  return "Jupiter couldn't prepare this swap. Try again in a moment.";
}

/** simulate=1 answers (negative codes so they never clash with Jupiter's). */
export const SIM_PROBLEM = {
  restricted: -10,
  unfunded: -11,
  failed: -12,
} as const;

/** /execute: code 0 is success; negatives are failures. */
export function friendlyExecuteError(code: number): string {
  switch (code) {
    case 0:
      return "Success";
    case -1:
      return "This order expired. Tap Buy again for a fresh price.";
    case -2:
    case -3:
    case -1002:
    case -1003:
    case -2002:
      return "The signed transaction was rejected. Tap Buy again.";
    case -1004:
    case -1005:
    case -2003:
      return "The price moved before your swap landed. Nothing was spent. Tap Buy again.";
    case -2004:
      return "The market maker declined this swap. Nothing was spent. Tap Buy again.";
    case -1000:
    case -2000:
      return "The network was busy and the swap didn't land. Nothing was spent. Try again.";
    default:
      return "The swap failed. Check Solscan before trying again.";
  }
}

/** Wallet adapters throw various error shapes when the user rejects. */
export function isUserRejection(e: unknown): boolean {
  const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e);
  return /reject|denied|declin|cancel|user closed/i.test(msg) || (e as { code?: number })?.code === 4001;
}
