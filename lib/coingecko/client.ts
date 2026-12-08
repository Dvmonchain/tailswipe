import "server-only";
import type { z } from "zod";
import { env } from "@/lib/env";
import { getCache } from "@/lib/cache";

/**
 * Thin typed CoinGecko Pro client.
 * - Server-only: the key never leaves the server.
 * - Shared cache (Redis or LRU) keyed by path, with per-endpoint TTLs.
 * - In-flight de-duplication: identical concurrent calls share one request.
 * - Retry with exponential backoff + jitter on 429/5xx, honouring retry-after.
 * - Every response is validated with zod.
 */

const PLAN = {
  pro: { base: "https://pro-api.coingecko.com/api/v3", header: "x-cg-pro-api-key" },
  demo: { base: "https://api.coingecko.com/api/v3", header: "x-cg-demo-api-key" },
} as const;
const { base: BASE_URL, header: KEY_HEADER } = PLAN[env.COINGECKO_API_PLAN];

/** True when this deployment can call paid-only endpoints. */
export const hasPaidPlan = () => env.COINGECKO_API_PLAN === "pro";
const MAX_RETRIES = 3;
const TIMEOUT_MS = 10_000;

export class CoinGeckoError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code:
      | "NOT_CONFIGURED"
      | "RATE_LIMITED"
      | "UPSTREAM"
      | "INVALID_RESPONSE"
      | "NOT_FOUND"
      /** Endpoint needs a paid CoinGecko plan (Demo key, or a 401 "exclusive to … plan"). */
      | "PLAN_REQUIRED",
  ) {
    super(message);
    this.name = "CoinGeckoError";
  }
}

const inflight = new Map<string, Promise<unknown>>();

/** When CoinGecko last said "too many requests": background jobs yield to users for a while. */
let lastRateLimitedAt = 0;
export const msSinceRateLimited = () => Date.now() - lastRateLimitedAt;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function logRateHeaders(path: string, headers: Headers) {
  const seen: string[] = [];
  headers.forEach((v, k) => {
    if (/rate|limit|credit/i.test(k)) seen.push(`${k}=${v}`);
  });
  if (seen.length) console.info(`[coingecko] ${path.split("?")[0]} ${seen.join(" ")}`);
}

async function rawFetch(path: string): Promise<unknown> {
  if (!env.COINGECKO_API_KEY) {
    throw new CoinGeckoError("COINGECKO_API_KEY is not set on the server", 500, "NOT_CONFIGURED");
  }
  let attempt = 0;
  for (;;) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetch(BASE_URL + path, {
        headers: { [KEY_HEADER]: env.COINGECKO_API_KEY, accept: "application/json" },
        signal: ctrl.signal,
        cache: "no-store", // we do our own caching
      });
    } catch (e) {
      clearTimeout(timer);
      if (attempt < MAX_RETRIES) {
        await sleep(backoff(attempt++));
        continue;
      }
      throw new CoinGeckoError(`Network error: ${(e as Error).message}`, 502, "UPSTREAM");
    }
    clearTimeout(timer);
    logRateHeaders(path, res.headers);

    if (res.ok) return res.json();

    if (res.status === 404) throw new CoinGeckoError("Not found", 404, "NOT_FOUND");
    if (res.status === 401 || res.status === 403) {
      const body = await res.text().catch(() => "");
      if (/exclusive|plan|upgrade|subscri/i.test(body)) {
        throw new CoinGeckoError("This needs a paid CoinGecko plan", 403, "PLAN_REQUIRED");
      }
    }

    if (res.status === 429) lastRateLimitedAt = Date.now();
    const retryable = res.status === 429 || res.status >= 500;
    if (retryable && attempt < MAX_RETRIES) {
      const ra = Number(res.headers.get("retry-after"));
      const wait = Number.isFinite(ra) && ra > 0 ? Math.min(ra * 1000, 10_000) : backoff(attempt);
      attempt++;
      console.warn(`[coingecko] ${res.status} on ${path.split("?")[0]}, retry ${attempt} in ${wait}ms`);
      await sleep(wait);
      continue;
    }
    throw new CoinGeckoError(
      `CoinGecko responded ${res.status}`,
      res.status,
      res.status === 429 ? "RATE_LIMITED" : "UPSTREAM",
    );
  }
}

function backoff(attempt: number) {
  return Math.min(500 * 2 ** attempt, 4_000) + Math.floor(Math.random() * 250);
}

/**
 * Fetch + validate + cache. `ttlSeconds` comes from the endpoint registry.
 */
export async function cgGet<S extends z.ZodTypeAny>(
  path: string,
  schema: S,
  ttlSeconds: number,
  opts: { paid?: boolean } = {},
): Promise<z.infer<S>> {
  if (opts.paid && !hasPaidPlan()) {
    throw new CoinGeckoError("This needs a paid CoinGecko plan", 403, "PLAN_REQUIRED");
  }
  const cache = getCache();
  const key = `cg:${path}`;
  const hit = await cache.get<z.infer<S>>(key);
  if (hit !== undefined) return hit;

  const existing = inflight.get(key);
  if (existing) return existing as Promise<z.infer<S>>;

  const p = (async () => {
    try {
      const json = await rawFetch(path);
      const parsed = schema.safeParse(json);
      if (!parsed.success) {
        console.error(`[coingecko] invalid response for ${path.split("?")[0]}`, parsed.error.issues.slice(0, 3));
        throw new CoinGeckoError("Unexpected response shape from CoinGecko", 502, "INVALID_RESPONSE");
      }
      await cache.set(key, parsed.data, ttlSeconds);
      return parsed.data as z.infer<S>;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, p);
  return p;
}
