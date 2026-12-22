import type { TimeRange } from "./slots";

export interface SlotWithHold extends TimeRange {
  id: string;
  held: boolean;
}

export interface StartOption {
  /** The free slot the customer picks as the start. */
  start: SlotWithHold;
  /** All N back-to-back slots the booking would hold. */
  run: SlotWithHold[];
}

/** Start times with `count` free, back-to-back slots. `slots` must be one barber's. */
export function startOptions(slots: SlotWithHold[], count: number): StartOption[] {
  const sorted = [...slots].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  return sorted.flatMap((start, index) => {
    const run = sorted.slice(index, index + count);
    const fits =
      run.length === count &&
      run.every((slot, i) => {
        const previous = run[i - 1];
        return (
          !slot.held && (!previous || Date.parse(previous.ends_at) === Date.parse(slot.starts_at))
        );
      });
    return fits ? [{ start, run }] : [];
  });
}

// Every booking time is shown in the shop's time zone, whatever the visitor's browser uses.
const timeZone = "Asia/Taipei";

export const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString("zh-TW", {
    timeZone,
    month: "long",
    day: "numeric",
    weekday: "short",
  });

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("zh-TW", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

export const formatPrice = (price: number, currency: string) =>
  new Intl.NumberFormat("zh-TW", {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: 0,
  }).format(price);

/** Supabase errors are plain objects, not `Error` instances. */
export function errMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    return String(error.message);
  }
  return String(error);
}
