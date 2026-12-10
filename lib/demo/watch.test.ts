import { afterEach, describe, expect, it, vi } from "vitest";
import { demoWatchConfig } from "./watch";

const ADDR = "7VHUFJHWu2CuExkJcJrzhQPJ2oygupTWkL2A2For4BmE";

describe("demo watch wallet gate", () => {
  it("is off by default", () => {
    expect(demoWatchConfig({})).toEqual({ enabled: false, address: null });
    expect(demoWatchConfig({ DEMO_WATCH_ADDRESS: ADDR })).toEqual({ enabled: false, address: null });
  });

  it("is on only locally with DEMO_WATCH=1 and a valid public address", () => {
    expect(demoWatchConfig({ DEMO_WATCH: "1", DEMO_WATCH_ADDRESS: ADDR })).toEqual({
      enabled: true,
      address: ADDR,
    });
    expect(demoWatchConfig({ DEMO_WATCH: "1", DEMO_WATCH_ADDRESS: "not-an-address" }).enabled).toBe(false);
  });

  it("is never on in a Vercel build, even with DEMO_WATCH=1", () => {
    expect(demoWatchConfig({ DEMO_WATCH: "1", DEMO_WATCH_ADDRESS: ADDR, VERCEL: "1" }).enabled).toBe(false);
    expect(
      demoWatchConfig({ DEMO_WATCH: "1", DEMO_WATCH_ADDRESS: ADDR, VERCEL_ENV: "production" }).enabled,
    ).toBe(false);
  });
});

describe("next.config inlines the address only when the gate is open", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const load = async () => (await import("../../next.config")).default.env?.NEXT_PUBLIC_DEMO_WATCH_ADDRESS;

  it("Vercel build: empty, so the client never registers the watch wallet", async () => {
    vi.stubEnv("DEMO_WATCH", "1");
    vi.stubEnv("DEMO_WATCH_ADDRESS", ADDR);
    vi.stubEnv("VERCEL", "1");
    expect(await load()).toBe("");
  });

  it("local build with DEMO_WATCH=1: the address", async () => {
    vi.stubEnv("DEMO_WATCH", "1");
    vi.stubEnv("DEMO_WATCH_ADDRESS", ADDR);
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("VERCEL_ENV", "");
    expect(await load()).toBe(ADDR);
  });
});
