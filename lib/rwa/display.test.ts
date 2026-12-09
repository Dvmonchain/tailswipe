import { describe, expect, it } from "vitest";
import { formatUnits, marketLine, trackingText, untilText } from "./display";
import { CLOSED_NOTE } from "./marketHours";

// Tue 8 Dec 2026, 15:00 UTC = 10:00 ET (open); 03:00 UTC = 22:00 ET Mon (closed).
const OPEN = Date.UTC(2026, 11, 8, 15, 0);
const CLOSED = Date.UTC(2026, 11, 8, 3, 0);

describe("RWA card display", () => {
  it("shows market hours only for stocks and ETFs", () => {
    expect(marketLine("commodity", true, OPEN)).toBeNull();
    expect(marketLine("pre_ipo", true, OPEN)).toBeNull();
    expect(marketLine("stock", true, OPEN)).toEqual({
      open: true,
      text: "US market open · closes in 6h 00m",
      note: null,
    });
  });
  it("uses the 24/7 note only for tokens that trade off-hours", () => {
    expect(marketLine("etf", true, CLOSED)?.note).toBe(CLOSED_NOTE);
    expect(marketLine("stock", "market_closed", CLOSED)).toEqual({
      open: false,
      text: "US market closed · opens in 11h 30m",
      note: "Buys open when the US market opens.",
    });
  });
  it("formats fractional amounts and tracking", () => {
    expect(formatUnits(1 / 133.4)).toBe("0.0075");
    expect(formatUnits(2.5)).toBe("2.5");
    expect(formatUnits(1520.4)).toBe("1,520");
    expect(trackingText(0.21)).toBe("+0.2%");
    expect(trackingText(-1.04)).toBe("−1.0%");
    expect(trackingText(null)).toBe("?");
    expect(untilText(26 * 3_600_000)).toBe("1d 2h");
  });
});
