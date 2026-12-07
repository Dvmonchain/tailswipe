import { describe, expect, it } from "vitest";
import { sparklineChange, sparklinePath } from "./Sparkline";

describe("sparklinePath", () => {
  it("returns empty for fewer than two points", () => {
    expect(sparklinePath([], 100, 50)).toBe("");
    expect(sparklinePath([1], 100, 50)).toBe("");
  });
  it("maps min to the bottom and max to the top, left to right", () => {
    const d = sparklinePath([1, 2], 100, 50, 0);
    expect(d).toBe("M0.0,50.0 L100.0,0.0");
  });
  it("handles a flat series without dividing by zero", () => {
    expect(sparklinePath([3, 3, 3], 100, 50, 0)).not.toContain("NaN");
  });
});

describe("sparklineChange", () => {
  it("measures the drawn window, first to last close", () => {
    expect(sparklineChange([2, 1, 3])).toBeCloseTo(50);
    expect(sparklineChange([4, 5, 2])).toBeCloseTo(-50);
  });
  it("is null when there is nothing to compare", () => {
    expect(sparklineChange([1])).toBeNull();
    expect(sparklineChange([0, 1])).toBeNull();
  });
});
