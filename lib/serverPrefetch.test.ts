import { afterEach, describe, expect, it, vi } from "vitest";
import { prefetchWithin } from "./serverPrefetch";

const later = <T,>(value: T, ms: number) => new Promise<T>((r) => setTimeout(() => r(value), ms));

describe("prefetchWithin", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("returns the data when it arrives in time", async () => {
    await expect(prefetchWithin(() => later("feed", 5), 200)).resolves.toBe("feed");
  });
  it("gives up after the budget (the browser fetches instead)", async () => {
    await expect(prefetchWithin(() => later("feed", 200), 10)).resolves.toBeNull();
  });
  it("turns errors into null", async () => {
    await expect(prefetchWithin(() => Promise.reject(new Error("429")), 100)).resolves.toBeNull();
  });
  it("is disabled by SERVER_PREFETCH=off", async () => {
    vi.stubEnv("SERVER_PREFETCH", "off");
    const work = vi.fn(() => later("feed", 1));
    await expect(prefetchWithin(work, 100)).resolves.toBeNull();
    expect(work).not.toHaveBeenCalled();
  });
});
