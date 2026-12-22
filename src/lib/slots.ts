export interface TimeRange {
  starts_at: string;
  ends_at: string;
}

/** Back-to-back slots of `minutes` that fit inside [from, to) and overlap nothing in `taken`. */
export function buildSlots(from: Date, to: Date, minutes: number, taken: TimeRange[]): TimeRange[] {
  const step = minutes * 60_000;
  const slots: TimeRange[] = [];
  for (let start = from.getTime(); start + step <= to.getTime(); start += step) {
    if (overlaps(start, start + step, taken)) continue;
    slots.push({
      starts_at: new Date(start).toISOString(),
      ends_at: new Date(start + step).toISOString(),
    });
  }
  return slots;
}

export function overlaps(start: number, end: number, taken: TimeRange[]): boolean {
  return taken.some((t) => start < Date.parse(t.ends_at) && end > Date.parse(t.starts_at));
}
