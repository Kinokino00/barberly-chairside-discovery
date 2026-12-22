import { describe, expect, it } from "vitest";

import { homePathForRole } from "@/lib/account-role";

describe("home path by role", () => {
  it("sends a shop to the shop dashboard", () => {
    expect(homePathForRole("shop")).toBe("/shop");
  });

  it.each(["customer", "admin", null, undefined])("sends %s to the customer page", (role) => {
    expect(homePathForRole(role)).toBe("/barbers");
  });
});
