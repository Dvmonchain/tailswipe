import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("./resolver", () => ({ currentBuild: () => null }));
vi.mock("./tradable", () => ({ currentBuyChecks: () => null }));

const { keepOnce } = await import("./background");

describe("keepOnce: one request per process holds background work", () => {
  it("only the first caller holds a running job; later callers return at once", async () => {
    let finish!: () => void;
    const job = new Promise<void>((r) => (finish = r));
    const held: Promise<unknown>[] = [];
    const schedule = (task: () => Promise<unknown>) => void held.push(task());
    expect(keepOnce("t:job", job, schedule)).toBe(true);
    expect(keepOnce("t:job", job, schedule)).toBe(false);
    expect(keepOnce("t:job", job, schedule)).toBe(false);
    expect(held).toHaveLength(1);
    finish();
    await held[0];
    // Done: the next run of the job can be held again.
    expect(keepOnce("t:job", Promise.resolve(), schedule)).toBe(true);
  });

  it("lets go before Vercel's limit even if the job is still running", async () => {
    vi.useFakeTimers();
    const never = new Promise<void>(() => {});
    let released = false;
    keepOnce("t:long", never, (task) => void task().then(() => (released = true)), 1_000);
    await vi.advanceTimersByTimeAsync(999);
    expect(released).toBe(false);
    await vi.advanceTimersByTimeAsync(2);
    expect(released).toBe(true);
    vi.useRealTimers();
  });

  it("nothing to hold when there is no work", () => {
    expect(keepOnce("t:none", null, () => {})).toBe(false);
  });
});
