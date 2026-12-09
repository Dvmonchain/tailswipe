import { describe, expect, it } from "vitest";
import { nextStats, type SwipeStats } from "./swipeStats";

const EMPTY: SwipeStats = { swiped: 0, sniped: 0, dodged: 0, streakDays: 0, lastDay: null };
const green = { level: "green" as const, flagged: false };
const red = { level: "red" as const, flagged: false };
const flaggedYellow = { level: "yellow" as const, flagged: true };

describe("nextStats", () => {
  const day1 = new Date(2026, 11, 7, 10);
  const day1Later = new Date(2026, 11, 7, 23, 59);
  const day2 = new Date(2026, 11, 8, 0, 5);
  const day4 = new Date(2026, 11, 10, 9);

  it("first swipe starts a 1-day streak", () => {
    const s = nextStats(EMPTY, "skip", green, day1);
    expect(s).toEqual({ swiped: 1, sniped: 0, dodged: 0, streakDays: 1, lastDay: "2026-12-07" });
  });

  it("counts snipes, and skipping red or flagged tokens as dodges", () => {
    let s = nextStats(EMPTY, "snipe", green, day1);
    s = nextStats(s, "skip", red, day1);
    s = nextStats(s, "skip", flaggedYellow, day1);
    s = nextStats(s, "skip", green, day1);
    expect(s).toMatchObject({ swiped: 4, sniped: 1, dodged: 2 });
  });

  it("buying a red token is not a dodge", () => {
    expect(nextStats(EMPTY, "snipe", red, day1).dodged).toBe(0);
  });

  it("same day keeps the streak, next day extends it, a gap resets it", () => {
    let s = nextStats(EMPTY, "skip", green, day1);
    s = nextStats(s, "skip", green, day1Later);
    expect(s.streakDays).toBe(1);
    s = nextStats(s, "skip", green, day2);
    expect(s.streakDays).toBe(2);
    s = nextStats(s, "skip", green, day4);
    expect(s.streakDays).toBe(1);
  });

  it("crosses month boundaries", () => {
    const s = nextStats(
      { ...EMPTY, streakDays: 5, lastDay: "2026-11-30" },
      "skip",
      green,
      new Date(2026, 11, 1),
    );
    expect(s.streakDays).toBe(6);
  });
});
