"use client";

import type { SafetyLevel } from "@/lib/safety/score";
import { createLocalStore } from "./localStore";

/**
 * Personal swipe stats (this browser only, nothing sent anywhere):
 * how many tokens you've judged, how many risky ones you dodged, and a
 * daily streak. Gives people a reason to come back.
 */
export interface SwipeStats {
  swiped: number;
  sniped: number;
  /** Skipped tokens that were red or had hard flags. */
  dodged: number;
  streakDays: number;
  /** YYYY-MM-DD (local) of the last swipe. */
  lastDay: string | null;
}

const EMPTY: SwipeStats = { swiped: 0, sniped: 0, dodged: 0, streakDays: 0, lastDay: null };
const store = createLocalStore<SwipeStats>(
  "tailswipe:stats:v1",
  EMPTY,
  (v): v is SwipeStats => typeof v === "object" && v !== null && typeof (v as SwipeStats).swiped === "number",
);

export const useSwipeStats = store.use;

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Pure: next stats after one swipe (exported for tests). */
export function nextStats(
  s: SwipeStats,
  action: "skip" | "snipe",
  token: { level: SafetyLevel; flagged: boolean },
  now: Date,
): SwipeStats {
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const streakDays = s.lastDay === today ? s.streakDays : s.lastDay === yesterday ? s.streakDays + 1 : 1;
  return {
    swiped: s.swiped + 1,
    sniped: s.sniped + (action === "snipe" ? 1 : 0),
    dodged: s.dodged + (action === "skip" && (token.level === "red" || token.flagged) ? 1 : 0),
    streakDays,
    lastDay: today,
  };
}

export function recordSwipe(action: "skip" | "snipe", token: { level: SafetyLevel; flagged: boolean }) {
  store.set(nextStats(store.get(), action, token, new Date()));
}
