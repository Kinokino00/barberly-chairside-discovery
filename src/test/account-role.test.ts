import { describe, expect, it } from "vitest";

import { accountRoleFromMetadata } from "@/lib/account-role";

describe("account roles", () => {
  it("recognizes a barber account", () => {
    expect(accountRoleFromMetadata({ role: "shop" })).toBe("shop");
  });

  it("recognizes a customer account", () => {
    expect(accountRoleFromMetadata({ role: "customer" })).toBe("customer");
  });

  it("never treats an unsupported metadata role as a barber", () => {
    expect(accountRoleFromMetadata({ role: "admin" })).toBe("customer");
  });
});
