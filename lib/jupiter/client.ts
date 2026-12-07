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

export type JupiterErrorCode =
  "RATE_LIMITED" | "BAD_REQUEST" | "UPSTREAM" | "TIMEOUT" | "NETWORK" | "INVALID_RESPONSE";

export class JupiterError extends Error {
  constructor(
    public readonly code: JupiterErrorCode,
    message: string,
    /** Jupiter's HTTP status, when it answered. */
    public readonly status: number | null = null,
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

/** Server log line for every Jupiter failure: path, kind, status, time. Never the key or the query. */
function logFailure(url: string, e: JupiterError, ms: number, attempt: number) {
  const path = new URL(url).pathname;
  console.warn(
    `[jupiter] ${path} failed: ${e.code}${e.status ? ` status=${e.status}` : ""} after ${ms}ms (attempt ${attempt}): ${e.message}`,
  );
}

async function once<S extends z.ZodTypeAny>(url: string, init: RequestInit, schema: S, timeoutMs: number) {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  } catch (e) {
    const timedOut = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    if (timedOut) throw new JupiterError("TIMEOUT", `no answer within ${timeoutMs}ms`);
    const cause =
      e instanceof Error ? ((e.cause as { code?: string } | undefined)?.code ?? e.message) : "unknown";
    throw new JupiterError("NETWORK", `could not connect (${String(cause).slice(0, 80)})`);
  }
  if (res.status === 429) throw new JupiterError("RATE_LIMITED", "rate limit", 429);
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new JupiterError("UPSTREAM", "non-JSON response", res.status);
  }
  const detail = (body as { error?: unknown; errorMessage?: unknown } | null) ?? {};
  const text =
    typeof detail.error === "string"
      ? detail.error
      : typeof detail.errorMessage === "string"
        ? detail.errorMessage
        : "";
  if (res.status === 400) {
    throw new JupiterError("BAD_REQUEST", text.slice(0, 200) || "Jupiter rejected the request", 400);
  }
  if (!res.ok) throw new JupiterError("UPSTREAM", text.slice(0, 200) || `HTTP ${res.status}`, res.status);
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new JupiterError("INVALID_RESPONSE", "unexpected response shape", res.status);
  return parsed.data as z.infer<S>;
}

const RETRYABLE: ReadonlySet<JupiterErrorCode> = new Set(["TIMEOUT", "NETWORK", "UPSTREAM"]);

/**
 * Calls Jupiter with per-attempt timeouts. Read-only calls (/order, /build:
 * nothing is signed or sent) retry once on timeouts, network errors and 5xx.
 * /execute never retries here: it submits a transaction.
 */
async function call<S extends z.ZodTypeAny>(
  url: string,
  init: RequestInit,
  schema: S,
  timeoutMs: number,
  attempts = 1,
) {
  for (let attempt = 1; ; attempt++) {
    const t0 = Date.now();
    try {
      return await once(url, init, schema, timeoutMs);
    } catch (e) {
      if (!(e instanceof JupiterError)) throw e;
      logFailure(url, e, Date.now() - t0, attempt);
      if (attempt >= attempts || !RETRYABLE.has(e.code)) throw e;
      await new Promise((r) => setTimeout(r, 350));
    }
  }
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
  // Jupiter normally answers in ~0.3s: 7s per attempt, one retry.
  return call(`${BASE}/order?${q}`, { headers: headers() }, JupOrderSchema, 7_000, 2);
}

export function jupExecute(body: {
  signedTransaction: string;
  requestId: string;
  lastValidBlockHeight?: string;
}) {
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
  return call(`${BASE}/build?${q}`, { headers: headers() }, JupBuildSchema, 7_000, 2);
}
