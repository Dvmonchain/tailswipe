import "server-only";
import type { z } from "zod";
import { env } from "@/lib/env";
import { JupBuildSchema, JupExecuteSchema, JupOrderSchema } from "@/lib/swap/types";

/**
 * Jupiter Swap API V2. Keyless works (0.5 RPS on /order, 20 RPS on /execute);
 * if JUPITER_API_KEY is set we send it as x-api-key for higher limits.
 * The key never leaves the server.
 */
const BASE = "https://api.jup.ag/swap/v2";

export type JupiterErrorCode = "RATE_LIMITED" | "BAD_REQUEST" | "UPSTREAM" | "INVALID_RESPONSE";

export class JupiterError extends Error {
  constructor(
    public readonly code: JupiterErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "JupiterError";
  }
}

function headers(extra?: Record<string, string>): Record<string, string> {
  const h: Record<string, string> = { accept: "application/json", ...extra };
  if (env.JUPITER_API_KEY) h["x-api-key"] = env.JUPITER_API_KEY;
  return h;
}

async function call<S extends z.ZodTypeAny>(url: string, init: RequestInit, schema: S, timeoutMs: number) {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  } catch {
    throw new JupiterError("UPSTREAM", "Jupiter did not respond");
  }
  if (res.status === 429) throw new JupiterError("RATE_LIMITED", "Jupiter rate limit");
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new JupiterError("UPSTREAM", `Jupiter returned non-JSON (${res.status})`);
  }
  if (res.status === 400) {
    const msg = (body as { error?: unknown })?.error;
    throw new JupiterError("BAD_REQUEST", typeof msg === "string" ? msg.slice(0, 200) : "Jupiter rejected the request");
  }
  if (!res.ok) throw new JupiterError("UPSTREAM", `Jupiter error ${res.status}`);
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new JupiterError("INVALID_RESPONSE", "Unexpected Jupiter response");
  return parsed.data as z.infer<S>;
}

export function jupOrder(params: {
  inputMint: string;
  outputMint: string;
  amount: string;
  taker?: string;
  slippageBps?: number;
}) {
  const q = new URLSearchParams({
    inputMint: params.inputMint,
    outputMint: params.outputMint,
    amount: params.amount,
    // v0 transactions: what wallet-adapter + web3.js 1.x can sign (D2).
    maxSupportedTransactionVersion: "0",
  });
  if (params.taker) q.set("taker", params.taker);
  if (params.slippageBps !== undefined) q.set("slippageBps", String(params.slippageBps));
  return call(`${BASE}/order?${q}`, { headers: headers() }, JupOrderSchema, 12_000);
}

export function jupExecute(body: { signedTransaction: string; requestId: string; lastValidBlockHeight?: string }) {
  return call(
    `${BASE}/execute`,
    { method: "POST", headers: headers({ "content-type": "application/json" }), body: JSON.stringify(body) },
    JupExecuteSchema,
    // /execute waits for the transaction to land; give it time.
    45_000,
  );
}

/**
 * GET /build: raw swap instructions (Metis router only) for a transaction we
 * assemble ourselves. Used by Blinks, where the wallet sends the transaction:
 * /order transactions must go through /execute (Jupiter docs), /build ones
 * must not. Shares the keyless 0.5 RPS bucket with /order.
 */
export function jupBuild(params: {
  inputMint: string;
  outputMint: string;
  amount: string;
  taker: string;
  slippageBps: number;
}) {
  const q = new URLSearchParams({
    inputMint: params.inputMint,
    outputMint: params.outputMint,
    amount: params.amount,
    taker: params.taker,
    slippageBps: String(params.slippageBps),
  });
  return call(`${BASE}/build?${q}`, { headers: headers() }, JupBuildSchema, 12_000);
}
