import { afterEach, describe, expect, it, vi } from "vitest";
import { getCache } from "./index";

describe("cache.claim (memory)", () => {
  afterEach(() => vi.useRealTimers());

  it("gives a key to one caller until it expires", async () => {
    vi.useFakeTimers();
    const cache = getCache();
    expect(cache.kind).toBe("memory");
    expect(await cache.claim("t:lock", 1_000)).toBe(true);
    expect(await cache.claim("t:lock", 1_000)).toBe(false);
    expect(await cache.claim("t:other", 1_000)).toBe(true);
    vi.advanceTimersByTime(1_001);
    expect(await cache.claim("t:lock", 1_000)).toBe(true);
  });
});
