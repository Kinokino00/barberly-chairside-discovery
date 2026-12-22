import { describe, expect, it } from "vitest";

import {
  formatTime,
  paymentDeadline,
  startOptions,
  timeOptions,
  type SlotWithHold,
} from "@/lib/booking";

const slot = (id: string, from: string, to: string, held = false): SlotWithHold => ({
  id,
  starts_at: `2026-12-23T${from}:00+08:00`,
  ends_at: `2026-12-23T${to}:00+08:00`,
  held,
});

const day = [
  slot("a", "10:00", "10:30"),
  slot("b", "10:30", "11:00"),
  slot("c", "11:00", "11:30"),
  slot("d", "11:30", "12:00", true),
  slot("e", "13:00", "13:30"),
];

const starts = (count: number) => startOptions(day, count).map((o) => o.start.id);

describe("startOptions", () => {
  it("offers every free slot for a one-slot service", () => {
    expect(starts(1)).toEqual(["a", "b", "c", "e"]);
  });

  it("needs N free back-to-back slots, without gaps or held slots", () => {
    expect(starts(3)).toEqual(["a"]);
    expect(starts(2)).toEqual(["a", "b"]);
    expect(starts(4)).toEqual([]);
  });

  it("never starts a three-slot service in the last two slots of the day", () => {
    const end = [
      slot("x", "16:30", "17:00"),
      slot("y", "17:00", "17:30"),
      slot("z", "17:30", "18:00"),
    ];
    expect(startOptions(end, 3).map((o) => o.start.id)).toEqual(["x"]);
  });

  it("keeps unavailable times in the list, without a run", () => {
    const options = timeOptions(day, 3, Date.parse("2026-12-23T09:00:00+08:00"));
    expect(options.map((o) => [o.start.id, o.run !== null])).toEqual([
      ["a", true],
      ["b", false],
      ["c", false],
      ["d", false],
      ["e", false],
    ]);
    const later = timeOptions(day, 1, Date.parse("2026-12-23T10:30:00+08:00"));
    expect(later.filter((o) => o.run).map((o) => o.start.id)).toEqual(["c", "e"]);
  });

  it("gives unpaid bookings until 18:00 Taipei time the next day", () => {
    const deadline = Date.parse("2026-12-23T18:00:00+08:00");
    expect(Date.parse(paymentDeadline("2026-12-22T00:10:00+08:00"))).toBe(deadline);
    expect(Date.parse(paymentDeadline("2026-12-22T23:50:00+08:00"))).toBe(deadline);
  });

  it("shows times in Taipei time", () => {
    expect(formatTime("2026-12-23T02:00:00Z")).toBe("10:00");
  });
});
