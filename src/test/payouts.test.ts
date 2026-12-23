import { describe, expect, it } from "vitest";

import { splitPrice, sumSplits, taipeiDay } from "@/lib/payouts";

describe("payout amounts", () => {
  it("splits a price 20/80 without losing a unit", () => {
    expect(splitPrice(2000, 0.2)).toEqual({ gross: 2000, platformCut: 400, shopCut: 1600 });
    expect(splitPrice(333, 0.2)).toEqual({ gross: 333, platformCut: 67, shopCut: 266 });
  });

  it("adds up the per-booking splits", () => {
    const total = sumSplits([splitPrice(3, 0.2), splitPrice(3, 0.2)]);
    expect(total).toEqual({ gross: 6, platformCut: 2, shopCut: 4 });
  });

  it("uses the Taipei calendar day", () => {
    expect(taipeiDay("2026-12-31T16:30:00Z")).toBe("2027-01-01");
  });
});
