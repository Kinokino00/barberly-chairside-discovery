import { describe, expect, it, vi } from "vitest";

import { commissionPct, recoverable, splitPrice, sumSplits, taipeiDay } from "@/lib/payouts";
import { canSelfRefund } from "@/lib/refund";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

describe("payout amounts", () => {
  it("splits a price 20/80 without losing a unit", () => {
    expect(splitPrice(2000, 0.2)).toEqual({ gross: 2000, platformCut: 400, shopCut: 1600 });
    expect(splitPrice(333, 0.2)).toEqual({ gross: 333, platformCut: 67, shopCut: 266 });
  });

  it("adds up the per-booking splits", () => {
    const total = sumSplits([splitPrice(3, 0.2), splitPrice(3, 0.2)]);
    expect(total).toEqual({ gross: 6, platformCut: 2, shopCut: 4 });
  });

  it("applies the rate of the day the booking was paid", () => {
    const rates = [
      { effective_from: "2026-01-01", platform_pct: 0.2 },
      { effective_from: "2027-01-01", platform_pct: 0.15 },
    ];
    expect(commissionPct(rates, "2026-12-31T15:59:00Z")).toBe(0.2);
    expect(commissionPct(rates, "2026-12-31T16:00:00Z")).toBe(0.15);
  });

  it("takes back only debts the batch covers in full", () => {
    expect(recoverable([1600, 800, 400], 2000)).toBe(2000);
    expect(recoverable([1600], 800)).toBe(0);
  });

  it("lets a customer refund up to 24 hours before the start", () => {
    const now = Date.parse("2026-12-23T00:00:00Z");
    expect(canSelfRefund("2026-12-24T00:00:00Z", now)).toBe(true);
    expect(canSelfRefund("2026-12-23T23:59:00Z", now)).toBe(false);
    expect(canSelfRefund(null, now)).toBe(false);
  });

  it("uses the Taipei calendar day", () => {
    expect(taipeiDay("2026-12-31T16:30:00Z")).toBe("2027-01-01");
  });
});
