import { describe, expect, it } from "vitest";

import { cancelAt, checkoutExpiresAt, stripeAmount } from "../../api/_payment";
import { paymentDeadline } from "@/lib/booking";

describe("payment rules", () => {
  it("charges TWD in cents and leaves zero-decimal currencies alone", () => {
    expect(stripeAmount(300, "twd")).toBe(30000);
    expect(stripeAmount(300, "JPY")).toBe(300);
  });

  it("cancels at the same moment the page shows", () => {
    for (const created of ["2026-12-22T09:03:00Z", "2026-12-22T17:30:00Z"]) {
      expect(cancelAt(created)).toBe(Date.parse(paymentDeadline(created)));
    }
  });

  it("closes Checkout before the booking is cancelled", () => {
    const created = "2026-12-22T09:00:00Z"; // cancelled 2026-12-23T10:00Z
    const at = (iso: string) => checkoutExpiresAt(created, Date.parse(iso));
    expect(at("2026-12-22T09:00:00Z")).toBe(Date.parse("2026-12-23T08:00:00Z") / 1000);
    expect(at("2026-12-23T08:00:00Z")).toBe(Date.parse("2026-12-23T09:55:00Z") / 1000);
    expect(at("2026-12-23T09:30:00Z")).toBeNull();
  });
});
