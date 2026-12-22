import { describe, expect, it } from "vitest";

import { buildSlots } from "@/lib/slots";

const at = (time: string) => new Date(`2027-01-05T${time}:00Z`);

describe("buildSlots", () => {
  it("fills a range with back-to-back slots and drops the remainder", () => {
    const slots = buildSlots(at("10:00"), at("11:45"), 30, []);
    expect(slots.map((s) => s.starts_at.slice(11, 16))).toEqual(["10:00", "10:30", "11:00"]);
  });

  it("skips times that are already published", () => {
    const taken = [{ starts_at: at("10:30").toISOString(), ends_at: at("11:00").toISOString() }];
    const slots = buildSlots(at("10:00"), at("11:30"), 30, taken);
    expect(slots.map((s) => s.starts_at.slice(11, 16))).toEqual(["10:00", "11:00"]);
  });
});
