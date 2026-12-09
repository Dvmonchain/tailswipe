import { describe, expect, it } from "vitest";
import type { TokenInfo } from "@/lib/coingecko/schemas";
import { holdingRisk } from "./report";

const base = {
  address: "x",
  gt_score: 72,
  is_honeypot: false,
  mint_authority: "no",
  freeze_authority: "no",
} as TokenInfo;

describe("holdingRisk", () => {
  it("is green for a clean token with a decent GT score", () => {
    expect(holdingRisk(base)).toMatchObject({ level: "green", issues: [] });
  });
  it("is red for any hard flag", () => {
    expect(holdingRisk({ ...base, freeze_authority: "yes" }).level).toBe("red");
    expect(holdingRisk({ ...base, mint_authority: "yes" }).level).toBe("red");
    expect(holdingRisk({ ...base, is_honeypot: true }).issues).toContain("Flagged as a honeypot");
  });
  it("is yellow for weak or missing scores and missing info", () => {
    expect(holdingRisk({ ...base, gt_score: 30 }).level).toBe("yellow");
    expect(holdingRisk({ ...base, gt_score: null }).level).toBe("yellow");
    expect(holdingRisk(null).level).toBe("yellow");
  });
});
