import "server-only";
import { LRUCache } from "lru-cache";
import { Redis } from "@upstash/redis";
import { createClient } from "redis";
import { env } from "@/lib/env";

/**
 * Cache adapter: Redis over TCP (REDIS_URL, e.g. Redis Cloud) or Upstash (REST) when configured,
 * otherwise an in-process LRU. Values are JSON-serializable. TTL is in seconds.
 */
export interface Cache {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  /**
   * Takes `key` for `ttlMs` if nobody holds it (Redis SET NX PX): true when this caller got it.
   * Lets serverless instances share one job (the RWA build) or one rate limit (Jupiter checks).
   */
  claim(key: string, ttlMs: number): Promise<boolean>;
  /** Many keys in one round trip (found keys only). */
  getMany<T>(keys: string[]): Promise<Map<string, T>>;
  kind: "redis" | "memory";
}

const KEY_PREFIX = "ts:v1:";

function memoryCache(): Cache {
  // Values are boxed because lru-cache's value type must be non-nullable.
  const lru = new LRUCache<string, { v: unknown }>({ max: 5_000 });
  const claims = new Map<string, number>();
  return {
    kind: "memory",
    async claim(key: string, ttlMs: number) {
      const now = Date.now();
      if ((claims.get(key) ?? 0) > now) return false;
      claims.set(key, now + ttlMs);
      return true;
    },
    async get<T>(key: string) {
      return lru.get(KEY_PREFIX + key)?.v as T | undefined;
    },
    async getMany<T>(keys: string[]) {
      const out = new Map<string, T>();
      for (const k of keys) {
        const v = lru.get(KEY_PREFIX + k);
        if (v) out.set(k, v.v as T);
      }
      return out;
    },
    async set<T>(key: string, value: T, ttlSeconds: number) {
      lru.set(KEY_PREFIX + key, { v: value }, { ttl: ttlSeconds * 1000 });
    },
  };
}

/**
 * Shared-cache backend: either Upstash (REST) or any Redis over TCP (Redis Cloud, REDIS_URL).
 * `mget` returns values in key order, undefined for misses.
 */
export interface Remote {
  get(key: string): Promise<unknown>;
  mget(keys: string[]): Promise<unknown[]>;
  set(key: string, value: unknown, ttlSeconds: number): Promise<void>;
  setNx(key: string, ttlMs: number): Promise<boolean>;
}

function upstashRemote(url: string, token: string): Remote {
  const redis = new Redis({ url, token });
  return {
    get: (k) => redis.get(k),
    mget: async (keys) => (keys.length ? redis.mget<unknown[]>(...keys) : []),
    set: async (k, v, ttl) => void (await redis.set(k, v, { ex: ttl })),
    setNx: async (k, ms) => (await redis.set(k, 1, { nx: true, px: ms })) === "OK",
  };
}

function tcpRemote(url: string): Remote {
  type Client = ReturnType<typeof createClient>;
  const g = globalThis as unknown as { __tailswipeRedis?: Promise<Client> };
  const client = () =>
    (g.__tailswipeRedis ??= (async () => {
      const c = createClient({
        url,
        // Fail fast: no command waits behind a dead connection (the offline queue would hang
        // requests for as long as the server refuses us), and give up reconnecting after a few
        // tries; the next call after the breaker's pause opens a fresh connection.
        disableOfflineQueue: true,
        socket: {
          connectTimeout: 3_000,
          reconnectStrategy: (n) => (n > 3 ? new Error("redis unreachable") : Math.min(n * 200, 1_000)),
        },
      });
      let logged = false;
      c.on("error", (e: Error) => {
        if (!logged) console.warn("[cache] redis connection", e.message);
        logged = true;
      });
      c.on("end", () => {
        g.__tailswipeRedis = undefined;
      });
      await c.connect();
      return c;
    })().catch((e) => {
      g.__tailswipeRedis = undefined; // retry on the next call
      throw e;
    }));
  const parse = (v: string | null | undefined) => (v == null ? undefined : (JSON.parse(v) as unknown));
  return {
    get: async (k) => parse(await (await client()).get(k)),
    mget: async (keys) => (keys.length ? (await (await client()).mGet(keys)).map(parse) : []),
    set: async (k, v, ttl) =>
      void (await (await client()).set(k, JSON.stringify(v), { expiration: { type: "EX", value: ttl } })),
    setNx: async (k, ms) =>
      (await (await client()).set(k, "1", { condition: "NX", expiration: { type: "PX", value: ms } })) ===
      "OK",
  };
}

/** No Redis command may hold a request longer than this. */
const OP_TIMEOUT_MS = 2_500;
/** After a failure, skip Redis for this long and serve from memory (the site never waits on it). */
const PAUSE_MS = 60_000;
const PAUSED = "redis paused after a recent failure";

/**
 * Circuit breaker around a remote: every call is time-limited, and one failure (an outage, a quota
 * error, a timeout) switches the remote off for `pauseMs`. While off, calls fail instantly and the
 * cache answers from memory, so a broken database slows nothing down.
 */
export function guarded(remote: Remote, opts: { timeoutMs?: number; pauseMs?: number } = {}): Remote {
  const timeoutMs = opts.timeoutMs ?? OP_TIMEOUT_MS;
  const pauseMs = opts.pauseMs ?? PAUSE_MS;
  let downUntil = 0;
  const run = async <T>(op: () => Promise<T>): Promise<T> => {
    if (Date.now() < downUntil) throw new Error(PAUSED);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        op(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(`redis timed out after ${timeoutMs}ms`)), timeoutMs);
        }),
      ]);
    } catch (e) {
      downUntil = Date.now() + pauseMs;
      throw e;
    } finally {
      clearTimeout(timer);
    }
  };
  return {
    get: (k) => run(() => remote.get(k)),
    mget: (keys) => run(() => remote.mget(keys)),
    set: (k, v, ttl) => run(() => remote.set(k, v, ttl)),
    setNx: (k, ms) => run(() => remote.setNx(k, ms)),
  };
}

/** Local memory keeps a copy this long, so repeat reads don't cost a Redis command. */
const LOCAL_TTL_S = 300;
/**
 * Values bigger than this stay in local memory only: keeps the shared store small (Redis Cloud's
 * free plan is 30 MB). The RWA universe is the one large value every instance needs.
 */
const MAX_REMOTE_BYTES = 256 * 1024;
const LARGE_ALLOWED = /^rwa:universe:/;

export function redisCache(remote: Remote): Cache {
  const fallback = memoryCache();
  const warn = (what: string, e: unknown) => {
    // One line when the breaker trips, not one per request while it's open.
    if ((e as Error).message === PAUSED) return;
    console.warn(`[cache] redis ${what} failed, using memory for ${PAUSE_MS / 1000}s`, (e as Error).message);
  };
  return {
    kind: "redis",
    async claim(key: string, ttlMs: number) {
      try {
        return await remote.setNx(KEY_PREFIX + "claim:" + key, Math.max(1, Math.round(ttlMs)));
      } catch (e) {
        warn("claim", e);
        return fallback.claim(key, ttlMs);
      }
    },
    async get<T>(key: string) {
      const local = await fallback.get<T>(key);
      if (local !== undefined) return local;
      try {
        const v = (await remote.get(KEY_PREFIX + key)) as T | null | undefined;
        if (v == null) return undefined;
        await fallback.set(key, v, LOCAL_TTL_S);
        return v;
      } catch (e) {
        warn("get", e);
        return undefined;
      }
    },
    async getMany<T>(keys: string[]) {
      const out = new Map<string, T>();
      const missing: string[] = [];
      for (const k of keys) {
        const local = await fallback.get<T>(k);
        if (local !== undefined) out.set(k, local);
        else missing.push(k);
      }
      // One MGET per 500 keys instead of one GET per key.
      for (let i = 0; i < missing.length; i += 500) {
        const chunk = missing.slice(i, i + 500);
        try {
          const vals = await remote.mget(chunk.map((k) => KEY_PREFIX + k));
          for (const [j, k] of chunk.entries()) {
            const v = vals[j] as T | null | undefined;
            if (v == null) continue;
            out.set(k, v);
            await fallback.set(k, v, LOCAL_TTL_S);
          }
        } catch (e) {
          warn("mget", e);
          break;
        }
      }
      return out;
    },
    async set<T>(key: string, value: T, ttlSeconds: number) {
      const ttl = Math.max(1, Math.round(ttlSeconds));
      await fallback.set(key, value, Math.min(ttl, LOCAL_TTL_S));
      if (!LARGE_ALLOWED.test(key) && JSON.stringify(value).length > MAX_REMOTE_BYTES) return;
      try {
        await remote.set(KEY_PREFIX + key, value, ttl);
      } catch (e) {
        warn("set", e);
      }
    },
  };
}

const globalForCache = globalThis as unknown as { __tailswipeCache?: Cache };

export function getCache(): Cache {
  if (!globalForCache.__tailswipeCache) {
    globalForCache.__tailswipeCache = env.REDIS_URL
      ? redisCache(guarded(tcpRemote(env.REDIS_URL)))
      : env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
        ? redisCache(guarded(upstashRemote(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN)))
        : memoryCache();
  }
  return globalForCache.__tailswipeCache;
}

/** Exposes Redis directly for features that need lists/counters (snipes, stats). */
export function getRedis(): Redis | null {
  return env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN })
    : null;
}
