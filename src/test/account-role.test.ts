import { describe, expect, it } from "vitest";

import { homePathForRole } from "@/lib/account-role";

describe("home path by role", () => {
  it("sends a shop to the shop dashboard", () => {
    expect(homePathForRole("shop")).toBe("/shop");
  });

  it("sends an admin to the payout page", () => {
    expect(homePathForRole("admin")).toBe("/admin/payouts");
  });

  it.each(["customer", null, undefined])("sends %s to the customer page", (role) => {
    expect(homePathForRole(role)).toBe("/barbers");
  });
});
