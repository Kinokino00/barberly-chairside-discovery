import { describe, expect, it } from "vitest";

import { barbers } from "@/data/barbers";
import { filterBarbers } from "@/lib/barber-search";

describe("barber discovery", () => {
  it("finds a barber by name regardless of letter case", () => {
    const results = filterBarbers(barbers, "  sOfIa ", "All");

    expect(results.map((barber) => barber.id)).toEqual(["sofia-reyes"]);
  });

  it("shows only barbers who offer the selected service", () => {
    const results = filterBarbers(barbers, "", "Beard");

    expect(results.map((barber) => barber.id)).toEqual(["jules-bennett"]);
  });

  it("combines a place search with the selected service", () => {
    const results = filterBarbers(barbers, "Peckham", "Perm");

    expect(results.map((barber) => barber.id)).toEqual(["amara-cole"]);
  });
});
