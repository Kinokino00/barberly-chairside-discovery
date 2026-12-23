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
