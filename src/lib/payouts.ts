export const payoutStatusText: Record<string, string> = {
  pending_transfer: "待轉帳 / Pending",
  transferred: "已轉帳 / Transferred",
  cancelled: "已取消 / Cancelled",
};

export interface Split {
  gross: number;
  platformCut: number;
  shopCut: number;
}

/** The platform's share is rounded per booking, the same way the database does it. */
export function splitPrice(price: number, platformPct: number): Split {
  // Work in basis points so that halves round up, as PostgreSQL's numeric round() does.
  const platformCut = Math.round((price * Math.round(platformPct * 10_000)) / 10_000);
  return { gross: price, platformCut, shopCut: price - platformCut };
}

export function sumSplits(splits: Split[]): Split {
  return splits.reduce(
    (total, s) => ({
      gross: total.gross + s.gross,
      platformCut: total.platformCut + s.platformCut,
      shopCut: total.shopCut + s.shopCut,
    }),
    { gross: 0, platformCut: 0, shopCut: 0 },
  );
}

/** The calendar day in Taipei, as YYYY-MM-DD. */
export function taipeiDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Taipei" });
}

/** The commission rate in force on the Taipei day a booking was paid. */
export function commissionPct(
  rates: { effective_from: string; platform_pct: number }[],
  paidAt: string,
): number {
  const day = taipeiDay(paidAt);
  const inForce = rates
    .filter((rate) => rate.effective_from <= day)
    .sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0];
  if (!inForce) throw new Error("沒有適用的抽成比例");
  return inForce.platform_pct;
}

/**
 * What build_payout will take back for earlier refunds: oldest first, each only in full.
 * `debts` must be in the order they were created.
 */
export function recoverable(debts: number[], shopShare: number): number {
  return debts.reduce((taken, debt) => (taken + debt <= shopShare ? taken + debt : taken), 0);
}
