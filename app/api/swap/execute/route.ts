import { VersionedTransaction } from "@solana/web3.js";
import { z } from "zod";
import { errorResponse, handleError, parseBody, rateLimit } from "@/lib/api/http";
import { trackSoon } from "@/lib/analytics";
import { jupExecute } from "@/lib/jupiter/client";
import { base64ToBytes } from "@/lib/solana/base64";
import { friendlyExecuteError } from "@/lib/swap/errors";
import type { SwapResult } from "@/lib/swap/types";

const Body = z.object({
  // A Solana transaction is at most 1232 bytes ≈ 1644 base64 chars.
  signedTransaction: z
    .string()
    .min(100)
    .max(1700)
    .regex(/^[A-Za-z0-9+/]+={0,2}$/, "must be base64"),
  requestId: z
    .string()
    .min(8)
    .max(100)
    .regex(/^[\w-]+$/),
  lastValidBlockHeight: z
    .string()
    .regex(/^\d{1,20}$/)
    .optional(),
});

/**
 * POST /api/swap/execute — forwards the user-signed transaction to Jupiter,
 * which broadcasts it and waits for the result. We never hold keys or sign.
 */
export async function POST(req: Request) {
  const limited = rateLimit(req, "swap-execute", 10);
  if (limited) return limited;
  const b = await parseBody(req, Body);
  if (!b.ok) return b.response;

  // Must decode as a real versioned transaction with at least one signature.
  try {
    const tx = VersionedTransaction.deserialize(base64ToBytes(b.data.signedTransaction));
    if (!tx.signatures.some((s) => s.some((byte) => byte !== 0))) {
      return errorResponse(400, "BAD_REQUEST", "Transaction is not signed.");
    }
  } catch {
    return errorResponse(400, "BAD_REQUEST", "signedTransaction is not a valid Solana transaction.");
  }

  try {
    const r = await jupExecute(b.data);
    const ok = r.status === "Success" && r.code === 0;
    const out: SwapResult = {
      ok,
      signature: r.signature || null,
      code: r.code,
      message: ok ? null : friendlyExecuteError(r.code),
      totalInputAmount: r.totalInputAmount ?? null,
      totalOutputAmount: r.totalOutputAmount ?? null,
    };
    trackSoon(ok ? "swap_success" : "swap_failed");
    if (!ok) console.warn("[swap] execute failed", { code: r.code });
    return Response.json(out, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return handleError(e);
  }
}
