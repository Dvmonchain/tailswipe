import "server-only";
import type { z } from "zod";
import { CoinGeckoError } from "@/lib/coingecko/client";
import { JupiterError } from "@/lib/jupiter/client";
import { RpcError } from "@/lib/solana/rpc";

/** Consistent error shape for every route: { error: { code, message } }. */
export type ErrorCode =
  | "BAD_REQUEST"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "UPSTREAM_RATE_LIMITED"
  | "UPSTREAM_ERROR"
  | "UPSTREAM_TIMEOUT"
  | "UPSTREAM_UNREACHABLE"
  | "NOT_CONFIGURED"
  | "KEY_REJECTED"
  | "UNAUTHORIZED"
  | "INTERNAL";

export function errorResponse(status: number, code: ErrorCode, message: string, headers?: HeadersInit) {
  return Response.json({ error: { code, message } }, { status, headers });
}

/** Maps any thrown error to a safe response. Never leaks internals. */
export function handleError(e: unknown): Response {
  if (e instanceof CoinGeckoError) {
    switch (e.code) {
      case "NOT_CONFIGURED":
        return errorResponse(
          503,
          "NOT_CONFIGURED",
          "Server is missing its CoinGecko API key. See README → Quick start.",
        );
      case "RATE_LIMITED":
        return errorResponse(503, "UPSTREAM_RATE_LIMITED", "Cooling down — fresh cards in 10s", {
          "retry-after": "10",
        });
      case "NOT_FOUND":
        return errorResponse(404, "NOT_FOUND", "Not found on CoinGecko");
      case "KEY_REJECTED":
        return errorResponse(
          502,
          "KEY_REJECTED",
          "Market data is unavailable: the server's CoinGecko key was refused.",
        );
      default:
        return errorResponse(502, "UPSTREAM_ERROR", "Market data is temporarily unavailable. Try again.");
    }
  }
  if (e instanceof JupiterError) {
    switch (e.code) {
      case "RATE_LIMITED":
        return errorResponse(503, "UPSTREAM_RATE_LIMITED", "Jupiter is busy. Try again in a few seconds.", {
          "retry-after": "3",
        });
      case "BAD_REQUEST":
        // Jupiter's own words are clear for these (seen live, Dec 2026).
        if (/minimum size/i.test(e.message)) {
          return errorResponse(
            400,
            "BAD_REQUEST",
            "This issuer's market makers need a little more than $1 after fees. Try $2.",
          );
        }
        if (/only usdc is available/i.test(e.message)) {
          return errorResponse(400, "BAD_REQUEST", "This token can only be bought with USDC.");
        }
        if (/market hours/i.test(e.message)) {
          return errorResponse(400, "BAD_REQUEST", "Buys open when the US market opens.");
        }
        return errorResponse(
          400,
          "BAD_REQUEST",
          "Jupiter couldn't route this swap. The token may not be tradable right now.",
        );
      case "TIMEOUT":
        return errorResponse(
          504,
          "UPSTREAM_TIMEOUT",
          "Jupiter didn't answer in time (we retried once). Check your connection and try again.",
        );
      case "NETWORK":
        return errorResponse(
          502,
          "UPSTREAM_UNREACHABLE",
          "Couldn't reach Jupiter. Check your internet connection and try again.",
        );
      default:
        return errorResponse(
          502,
          "UPSTREAM_ERROR",
          `Jupiter returned an error${e.status ? ` (HTTP ${e.status})` : ""}. Try again in a moment.`,
        );
    }
  }
  if (e instanceof RpcError) {
    return errorResponse(502, "UPSTREAM_ERROR", "Couldn't reach the Solana network. Try again.");
  }
  console.error("[api] unhandled", e instanceof Error ? e.message : "unknown error");
  return errorResponse(500, "INTERNAL", "Something went wrong");
}

/** Validates URLSearchParams against a zod object schema. */
export function parseQuery<S extends z.ZodTypeAny>(
  url: string,
  schema: S,
): { ok: true; data: z.infer<S> } | { ok: false; response: Response } {
  const params = Object.fromEntries(new URL(url).searchParams);
  const r = schema.safeParse(params);
  if (r.success) return { ok: true, data: r.data };
  const msg = r.error.issues.map((i) => `${i.path.join(".") || "query"}: ${i.message}`).join("; ");
  return { ok: false, response: errorResponse(400, "BAD_REQUEST", msg) };
}

/** Validates a JSON body against a zod schema. */
export async function parseBody<S extends z.ZodTypeAny>(
  req: Request,
  schema: S,
): Promise<{ ok: true; data: z.infer<S> } | { ok: false; response: Response }> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return { ok: false, response: errorResponse(400, "BAD_REQUEST", "Body must be valid JSON") };
  }
  const r = schema.safeParse(json);
  if (r.success) return { ok: true, data: r.data };
  const msg = r.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; ");
  return { ok: false, response: errorResponse(400, "BAD_REQUEST", msg) };
}

// ---------------- Per-IP rate limiting ----------------
// Fixed-window counter in process memory. Good enough to stop a single client
// hammering an instance; CoinGecko itself is protected by the shared cache.

const windows = new Map<string, { count: number; resetAt: number }>();

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

/**
 * Returns a 429 Response if the caller exceeded `limit` requests in
 * `windowSeconds` for this bucket, otherwise null.
 */
export function rateLimit(req: Request, bucket: string, limit: number, windowSeconds = 60): Response | null {
  const key = `${bucket}:${clientIp(req)}`;
  const now = Date.now();
  const w = windows.get(key);
  if (!w || w.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    if (windows.size > 10_000) pruneWindows(now);
    return null;
  }
  w.count++;
  if (w.count > limit) {
    const retry = Math.ceil((w.resetAt - now) / 1000);
    return errorResponse(429, "RATE_LIMITED", `Too many requests. Try again in ${retry}s.`, {
      "retry-after": String(retry),
    });
  }
  return null;
}

function pruneWindows(now: number) {
  for (const [k, v] of windows) if (v.resetAt <= now) windows.delete(k);
}
