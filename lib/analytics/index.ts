import "server-only";
import { getRedis } from "@/lib/cache";
import { CLIENT_EVENTS, SERVER_EVENTS, type EventName, type StatsResponse } from "./events";

/**
 * Anonymous counters per event per UTC day (Redis when configured, else
 * process memory, which resets on restart and is fine for local/demo use).
 * Counts only, never identities.
 */
const ALL: EventName[] = [...CLIENT_EVENTS, ...SERVER_EVENTS];
const PREFIX = "ts:v1:stats";
const DAY_TTL = 40 * 24 * 3600;

const day = (d = new Date()) => d.toISOString().slice(0, 10);
const daysBack = (n: number) =>
  Array.from({ length: n }, (_, i) => day(new Date(Date.now() - i * 86_400_000)));

const g = globalThis as unknown as { __tsStats?: Map<string, number> };
const mem = (g.__tsStats ??= new Map<string, number>());

export async function track(event: EventName, by = 1): Promise<void> {
  const keys = [`${PREFIX}:${event}:all`, `${PREFIX}:${event}:${day()}`];
  const redis = getRedis();
  if (redis) {
    try {
      const p = redis.pipeline();
      p.incrby(keys[0]!, by);
      p.incrby(keys[1]!, by);
      p.expire(keys[1]!, DAY_TTL);
      await p.exec();
      return;
    } catch {
      // fall through to memory so stats never break a request
    }
  }
  for (const k of keys) mem.set(k, (mem.get(k) ?? 0) + by);
}

/** Fire-and-forget variant for request handlers. */
export function trackSoon(event: EventName, by = 1) {
  void track(event, by).catch(() => {});
}

export async function getStats(): Promise<StatsResponse> {
  const days = daysBack(7);
  const totals: StatsResponse["totals"] = {};
  const last7d: StatsResponse["last7d"] = {};
  const redis = getRedis();
  if (redis) {
    try {
      const keys = ALL.flatMap((e) => [`${PREFIX}:${e}:all`, ...days.map((d) => `${PREFIX}:${e}:${d}`)]);
      const vals = await redis.mget<(number | string | null)[]>(...keys);
      const per = 1 + days.length;
      ALL.forEach((e, i) => {
        const chunk = vals.slice(i * per, (i + 1) * per).map((v) => Number(v ?? 0));
        if (chunk[0]) totals[e] = chunk[0];
        const week = chunk.slice(1).reduce((a, b) => a + b, 0);
        if (week) last7d[e] = week;
      });
      return { totals, last7d, storage: "redis", generatedAt: new Date().toISOString() };
    } catch {
      // fall back to memory
    }
  }
  for (const e of ALL) {
    const t = mem.get(`${PREFIX}:${e}:all`) ?? 0;
    if (t) totals[e] = t;
    const w = days.reduce((a, d) => a + (mem.get(`${PREFIX}:${e}:${d}`) ?? 0), 0);
    if (w) last7d[e] = w;
  }
  return { totals, last7d, storage: "memory", generatedAt: new Date().toISOString() };
}
