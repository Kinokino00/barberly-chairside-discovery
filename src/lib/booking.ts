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

export interface TimeOption {
  start: SlotWithHold;
  /** The slots a booking from here would hold, or null if it can't start here. */
  run: SlotWithHold[] | null;
}

/** Every slot in time order, with the ones a `count`-slot service can't start at marked. */
export function timeOptions(slots: SlotWithHold[], count: number, now: number): TimeOption[] {
  const runs = new Map(startOptions(slots, count).map((o) => [o.start.id, o.run]));
  return [...slots]
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
    .map((start) => ({
      start,
      run: Date.parse(start.starts_at) > now ? (runs.get(start.id) ?? null) : null,
    }));
}

/** Midnight today in Taipei. */
export function startOfToday(): string {
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Taipei" });
  return new Date(`${day}T00:00:00+08:00`).toISOString();
}

/** Unpaid bookings are cancelled at 18:00 Taipei time on the day after they were made. */
export function paymentDeadline(createdAt: string): string {
  const day = new Date(createdAt).toLocaleDateString("en-CA", { timeZone: "Asia/Taipei" });
  const at = new Date(`${day}T18:00:00+08:00`);
  at.setUTCDate(at.getUTCDate() + 1);
  return at.toISOString();
}

export const unavailableNote = "灰色時間不能預約：已被預約、已過時間，或後面的連續空檔不夠。";

export const timeChipClass =
  "rounded-full border px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:line-through disabled:opacity-60";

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
