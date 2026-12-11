import { describe, expect, it, vi } from "vitest";
import { guarded, redisCache, type Remote } from "./index";

/** A remote whose calls hang forever (a refused / exhausted database) or throw at once. */
function fakeRemote(mode: { hang?: boolean; fail?: boolean }) {
  const calls = { n: 0 };
  const op = <T>(value: T) => {
    calls.n++;
    if (mode.hang) return new Promise<T>(() => {});
    if (mode.fail) return Promise.reject(new Error("ERR max requests limit exceeded"));
    return Promise.resolve(value);
  };
  const remote: Remote = {
    get: () => op<unknown>(undefined),
    mget: (keys) => op<unknown[]>(keys.map(() => undefined)),
    set: () => op<void>(undefined),
    setNx: () => op(true),
  };
  return { remote, calls };
}

describe("cache circuit breaker", () => {
  it("a hanging database can't hold a request longer than the timeout", async () => {
    const { remote } = fakeRemote({ hang: true });
    const cache = redisCache(guarded(remote, { timeoutMs: 50, pauseMs: 10_000 }));
    const t0 = Date.now();
    expect(await cache.get("k")).toBeUndefined();
    expect(Date.now() - t0).toBeLessThan(1_000);
  });

  it("after one failure it skips the database and serves from memory", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { remote, calls } = fakeRemote({ fail: true });
    const cache = redisCache(guarded(remote, { timeoutMs: 50, pauseMs: 10_000 }));
    await cache.set("k", { v: 1 }, 60);
    expect(calls.n).toBe(1);
    // Paused: no more calls to the database, and memory still answers.
    expect(await cache.get<{ v: number }>("k")).toEqual({ v: 1 });
    expect(await cache.get("other")).toBeUndefined();
    await cache.set("k2", 2, 60);
    expect(await cache.claim("lock", 1_000)).toBe(true);
    expect(calls.n).toBe(1);
    expect(warn).toHaveBeenCalledTimes(1); // one log line per outage, not one per request
    warn.mockRestore();
  });

  it("tries the database again once the pause is over", async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const mode = { fail: true };
    const { remote, calls } = fakeRemote(mode);
    const cache = redisCache(guarded(remote, { timeoutMs: 50, pauseMs: 1_000 }));
    await cache.get("a");
    expect(calls.n).toBe(1);
    await cache.get("b");
    expect(calls.n).toBe(1);
    mode.fail = false;
    vi.advanceTimersByTime(1_001);
    await cache.get("c");
    expect(calls.n).toBe(2);
    warn.mockRestore();
    vi.useRealTimers();
  });
});
