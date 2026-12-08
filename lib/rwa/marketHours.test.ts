import { describe, expect, it } from "vitest";
import { marketStatus } from "./marketHours";

// Helper: a UTC instant. New York is UTC-5 in winter (EST) and UTC-4 in summer (EDT).
const utc = (iso: string) => Date.parse(iso);
const iso = (ms: number) => new Date(ms).toISOString();

describe("marketStatus", () => {
  it("is open on a normal weekday afternoon and closes at 16:00 New York", () => {
    const s = marketStatus(utc("2026-12-08T15:00:00Z")); // Tue 10:00 EST
    expect(s.open).toBe(true);
    expect(iso(s.nextChange)).toBe("2026-12-08T21:00:00.000Z");
  });

  it("opens exactly at 09:30 and closes exactly at 16:00", () => {
    expect(marketStatus(utc("2026-12-08T14:29:00Z")).open).toBe(false);
    expect(marketStatus(utc("2026-12-08T14:30:00Z")).open).toBe(true);
    expect(marketStatus(utc("2026-12-08T20:59:00Z")).open).toBe(true);
    const after = marketStatus(utc("2026-12-08T21:00:00Z"));
    expect(after).toMatchObject({ open: false, reason: "after_close" });
    expect(iso(after.nextChange)).toBe("2026-12-09T14:30:00.000Z");
  });

  it("before the open says so and points at today's 09:30", () => {
    const s = marketStatus(utc("2026-12-08T12:00:00Z"));
    expect(s).toMatchObject({ open: false, reason: "before_open" });
    expect(iso(s.nextChange)).toBe("2026-12-08T14:30:00.000Z");
  });

  it("is closed all weekend and reopens Monday 09:30", () => {
    const s = marketStatus(utc("2026-12-12T17:00:00Z")); // Saturday
    expect(s).toMatchObject({ open: false, reason: "weekend" });
    expect(iso(s.nextChange)).toBe("2026-12-14T14:30:00.000Z");
    // Friday evening also points to Monday.
    expect(iso(marketStatus(utc("2026-12-11T22:00:00Z")).nextChange)).toBe("2026-12-14T14:30:00.000Z");
  });

  it("is closed on NYSE holidays (Christmas 2026) and skips them for the next open", () => {
    const s = marketStatus(utc("2026-12-25T16:00:00Z"));
    expect(s).toMatchObject({ open: false, reason: "holiday" });
    expect(iso(s.nextChange)).toBe("2026-12-28T14:30:00.000Z");
  });

  it("closes at 13:00 on early-close days (Christmas Eve 2026)", () => {
    const s = marketStatus(utc("2026-12-24T17:00:00Z")); // 12:00 EST
    expect(s).toMatchObject({ open: true, earlyClose: true });
    expect(iso(s.nextChange)).toBe("2026-12-24T18:00:00.000Z");
    expect(marketStatus(utc("2026-12-24T18:30:00Z"))).toMatchObject({ open: false, reason: "after_close" });
  });

  it("uses summer time (EDT) correctly", () => {
    expect(marketStatus(utc("2026-07-01T13:30:00Z")).open).toBe(true); // 09:30 EDT
    expect(marketStatus(utc("2026-07-01T13:29:00Z")).open).toBe(false);
  });

  it("handles the DST switch over a weekend (Mar 2027)", () => {
    // Fri 12 Mar 2027 after close (EST); clocks spring forward Sun 14 Mar; Monday opens 13:30Z (EDT).
    const s = marketStatus(utc("2027-03-12T22:00:00Z"));
    expect(iso(s.nextChange)).toBe("2027-03-15T13:30:00.000Z");
  });

  it("observed holidays: Independence Day 2026 is Friday 3 July", () => {
    expect(marketStatus(utc("2026-07-03T15:00:00Z"))).toMatchObject({ open: false, reason: "holiday" });
  });
});
