import { afterEach, describe, expect, it, vi } from "vitest";
import { JupiterError, jupOrder } from "./client";

const ORDER = {
  requestId: "r1",
  inputMint: "So11111111111111111111111111111111111111112",
  outputMint: "2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv",
  transaction: null,
  inAmount: "16336270",
  outAmount: "285666285",
  swapType: "aggregator",
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const args = {
  inputMint: "So11111111111111111111111111111111111111112",
  outputMint: "2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv",
  amount: "16336270",
};

describe("jupOrder retries and errors", () => {
  afterEach(() => vi.unstubAllGlobals());
  vi.spyOn(console, "warn").mockImplementation(() => {});

  it("retries once after a network failure, then succeeds", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET" } }))
      .mockResolvedValueOnce(json(ORDER));
    vi.stubGlobal("fetch", fetchMock);
    const r = await jupOrder(args);
    expect(r.outAmount).toBe("285666285");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reports a timeout as TIMEOUT after two attempts", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error("aborted"), { name: "TimeoutError" }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(jupOrder(args)).rejects.toMatchObject({ code: "TIMEOUT" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps Jupiter's status and message on 5xx", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () => json({ error: "Failed to get quotes" }, 503)),
    );
    const e = await jupOrder(args).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(JupiterError);
    expect(e).toMatchObject({ code: "UPSTREAM", status: 503, message: "Failed to get quotes" });
  });

  it("does not retry rate limits or bad requests", async () => {
    const f429 = vi.fn().mockImplementation(async () => json({}, 429));
    vi.stubGlobal("fetch", f429);
    await expect(jupOrder(args)).rejects.toMatchObject({ code: "RATE_LIMITED", status: 429 });
    expect(f429).toHaveBeenCalledTimes(1);

    const f400 = vi.fn().mockImplementation(async () => json({ error: "Invalid outputMint" }, 400));
    vi.stubGlobal("fetch", f400);
    await expect(jupOrder(args)).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "Invalid outputMint",
    });
    expect(f400).toHaveBeenCalledTimes(1);
  });
});
