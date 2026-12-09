/**
 * US stock market (NYSE) regular-session status, computed in America/New_York.
 * Holidays and 1:00 p.m. early closes are copied from nyse.com/markets/hours-calendars
 * (fetched 8 Dec 2026). This is a published schedule, not market data.
 * Pure: pass `now` to test.
 */

const TZ = "America/New_York";
const OPEN_MIN = 9 * 60 + 30;
const CLOSE_MIN = 16 * 60;
const EARLY_CLOSE_MIN = 13 * 60;

export const NYSE_HOLIDAYS = new Set([
  // 2026
  "2026-01-01",
  "2026-01-19",
  "2026-02-16",
  "2026-04-03",
  "2026-05-25",
  "2026-06-19",
  "2026-07-03",
  "2026-09-07",
  "2026-11-26",
  "2026-12-25",
  // 2027
  "2027-01-01",
  "2027-01-18",
  "2027-02-15",
  "2027-03-26",
  "2027-05-31",
  "2027-06-18",
  "2027-07-05",
  "2027-09-06",
  "2027-11-25",
  "2027-12-24",
  // 2028 (no New Year's Day holiday: Jan 1 is a Saturday)
  "2028-01-17",
  "2028-02-21",
  "2028-04-14",
  "2028-05-29",
  "2028-06-19",
  "2028-07-04",
  "2028-09-04",
  "2028-11-23",
  "2028-12-25",
]);

export const NYSE_EARLY_CLOSES = new Set([
  "2026-11-27",
  "2026-12-24",
  "2027-11-26",
  "2028-07-03",
  "2028-11-24",
]);

export type MarketStatus = {
  open: boolean;
  /** Why it's closed, in plain words; null while open. */
  reason: "weekend" | "holiday" | "before_open" | "after_close" | null;
  earlyClose: boolean;
  /** Next open/close moment (UTC ms). */
  nextChange: number;
};

type NyParts = { date: string; weekday: number; minutes: number };

const fmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function nyParts(ms: number): NyParts {
  const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    weekday: WEEKDAYS.indexOf(p.weekday!),
    minutes: Number(p.hour) * 60 + Number(p.minute) + Number(p.second) / 60,
  };
}

const isTradingDay = (p: NyParts) => p.weekday >= 1 && p.weekday <= 5 && !NYSE_HOLIDAYS.has(p.date);
const closeMin = (date: string) => (NYSE_EARLY_CLOSES.has(date) ? EARLY_CLOSE_MIN : CLOSE_MIN);

/** UTC ms of `targetMin` (New York wall clock) `dayOffset` days after `from`. */
function msAtNyMinute(fromMs: number, from: NyParts, targetMin: number, dayOffset: number) {
  let guess = fromMs + (dayOffset * 1440 + targetMin - from.minutes) * 60_000;
  // A DST change in between shifts the wall clock by an hour; one correction fixes it.
  const got = nyParts(guess);
  if (Math.abs(got.minutes - targetMin) > 0.01) guess += (targetMin - got.minutes) * 60_000;
  return Math.round(guess / 60_000) * 60_000;
}

export function marketStatus(now: number = Date.now()): MarketStatus {
  const p = nyParts(now);
  const trading = isTradingDay(p);
  const close = closeMin(p.date);

  if (trading && p.minutes >= OPEN_MIN && p.minutes < close) {
    return {
      open: true,
      reason: null,
      earlyClose: close !== CLOSE_MIN,
      nextChange: msAtNyMinute(now, p, close, 0),
    };
  }

  const reason: MarketStatus["reason"] =
    p.weekday === 0 || p.weekday === 6
      ? "weekend"
      : NYSE_HOLIDAYS.has(p.date)
        ? "holiday"
        : p.minutes < OPEN_MIN
          ? "before_open"
          : "after_close";

  // Next open: today if before the open on a trading day, else the next trading day.
  let offset = trading && p.minutes < OPEN_MIN ? 0 : 1;
  for (; offset < 14; offset++) {
    const day = nyParts(now + offset * 86_400_000);
    if (isTradingDay(day)) break;
  }
  return { open: false, reason, earlyClose: false, nextChange: msAtNyMinute(now, p, OPEN_MIN, offset) };
}

export const CLOSED_NOTE = "Token trades 24/7; price may drift from the underlying until the market reopens.";
