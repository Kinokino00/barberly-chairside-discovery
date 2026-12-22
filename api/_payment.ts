// Pure payment rules, kept apart from the handlers so they can be tested.

// Currencies Stripe charges without a smaller unit. TWD is not one of them.
const ZERO_DECIMAL = new Set([
  "bif",
  "clp",
  "djf",
  "gnf",
  "jpy",
  "kmf",
  "krw",
  "mga",
  "pyg",
  "rwf",
  "vnd",
  "vuv",
  "xaf",
  "xof",
  "xpf",
]);

/** A whole-unit price in Stripe's smallest unit: TWD 300 becomes 30000. */
export function stripeAmount(price: number, currency: string): number {
  return price * (ZERO_DECIMAL.has(currency.toLowerCase()) ? 1 : 100);
}

/** When the database cancels an unpaid booking: 18:00 Taipei on the day after it was made. */
export function cancelAt(createdAt: string): number {
  const day = new Date(createdAt).toLocaleDateString("en-CA", { timeZone: "Asia/Taipei" });
  return Date.parse(`${day}T18:00:00+08:00`) + 24 * 60 * 60 * 1000;
}

const MINUTE = 60 * 1000;

/**
 * When the Checkout page should stop accepting payment, in Unix seconds, so that nobody can pay
 * for a booking that has already been cancelled. Null if there is too little time left: Stripe
 * needs a session to stay open for at least 30 minutes.
 */
export function checkoutExpiresAt(createdAt: string, now: number): number | null {
  const latest = Math.min(cancelAt(createdAt) - 5 * MINUTE, now + 23 * 60 * MINUTE);
  return latest - now >= 31 * MINUTE ? Math.floor(latest / 1000) : null;
}
