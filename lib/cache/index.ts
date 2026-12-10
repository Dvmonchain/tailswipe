import "server-only";
import { LRUCache } from "lru-cache";
import { Redis } from "@upstash/redis";
import { env } from "@/lib/env";

/**
 * Cache adapter: Upstash Redis (REST) when configured, otherwise an
 * in-process LRU. Values are JSON-serializable. TTL is in seconds.
 */
export interface Cache {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  /**
   * Takes `key` for `ttlMs` if nobody holds it (Redis SET NX PX): true when this caller got it.
   * Lets serverless instances share one job (the RWA build) or one rate limit (Jupiter checks).
   */
  claim(key: string, ttlMs: number): Promise<boolean>;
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
    async set<T>(key: string, value: T, ttlSeconds: number) {
      lru.set(KEY_PREFIX + key, { v: value }, { ttl: ttlSeconds * 1000 });
    },
  };
}

function redisCache(url: string, token: string): Cache {
  const redis = new Redis({ url, token });
  const fallback = memoryCache();
  return {
    kind: "redis",
    async claim(key: string, ttlMs: number) {
      try {
        const ok = await redis.set(KEY_PREFIX + "claim:" + key, 1, {
          nx: true,
          px: Math.max(1, Math.round(ttlMs)),
        });
        return ok === "OK";
      } catch (e) {
        console.warn("[cache] redis claim failed, using memory", (e as Error).message);
        return fallback.claim(key, ttlMs);
      }
    },
    async get<T>(key: string) {
      // Hot-path: check local memory first to save a network round trip.
      const local = await fallback.get<T>(key);
      if (local !== undefined) return local;
      try {
        const v = await redis.get<T>(KEY_PREFIX + key);
        return v ?? undefined;
      } catch (e) {
        console.warn("[cache] redis get failed, using memory", (e as Error).message);
        return undefined;
      }
    },
    async set<T>(key: string, value: T, ttlSeconds: number) {
      await fallback.set(key, value, Math.min(ttlSeconds, 30));
      try {
        await redis.set(KEY_PREFIX + key, value, { ex: Math.max(1, Math.round(ttlSeconds)) });
      } catch (e) {
        console.warn("[cache] redis set failed", (e as Error).message);
      }
    },
  };
}

const globalForCache = globalThis as unknown as { __tailswipeCache?: Cache };

export function getCache(): Cache {
  if (!globalForCache.__tailswipeCache) {
    globalForCache.__tailswipeCache =
      env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
        ? redisCache(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN)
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
