import { useQuery } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { useEffect } from "react";
import { Navigate } from "react-router-dom";

import { ShopLayout } from "@/components/shop/ShopLayout";
import { cardClass, headingClass } from "@/components/shop/styles";
import { useProfile } from "@/hooks/use-profile";
import { usePlatformSettings } from "@/hooks/use-settings";
import { supabase } from "@/integrations/supabase/client";
import { errMessage, formatDay, formatPrice } from "@/lib/booking";
import { commissionPct, payoutStatusText, splitPrice, sumSplits, taipeiDay } from "@/lib/payouts";

async function fetchEarnings(shopId: string) {
  const [owed, settled, payouts, rates, refunds] = await Promise.all([
    supabase
      .from("owed_bookings")
      .select("booking_id, paid_at, barber_name, price, platform_cut, shop_cut")
      // The view also shows this account's own purchases elsewhere to admins and customers.
      .eq("shop_id", shopId)
      .order("paid_at", { ascending: false }),
    supabase
      .from("bookings")
      .select("id, price, paid_at, payout_id, services!inner(barbers!inner(name, shop_id))")
      .eq("services.barbers.shop_id", shopId)
      // A refunded booking is cancelled but stays in the batch that paid it out.
      .not("payout_id", "is", null)
      .order("paid_at", { ascending: false }),
    supabase
      .from("payouts")
      .select("id, status, created_at, marked_transferred_at, shop_cut, adjustment")
      .eq("shop_id", shopId)
      .neq("status", "cancelled")
      .order("created_at", { ascending: false }),
    supabase.from("commission_rates").select("effective_from, platform_pct"),
    supabase
      .from("refunds")
      .select("booking_id, shop_clawback, recovered_payout_id")
      .eq("shop_id", shopId)
      .eq("status", "done"),
  ]);
  if (owed.error) throw owed.error;
  if (settled.error) throw settled.error;
  if (payouts.error) throw payouts.error;
  if (rates.error) throw rates.error;
  if (refunds.error) throw refunds.error;
  const refunded = new Set(refunds.data.map((refund) => refund.booking_id));

  // Every column of a view is typed as nullable; these come from required columns.
  const owedRows = owed.data.map((row) => ({
    id: row.booking_id as string,
    paidAt: row.paid_at as string,
    barberName: row.barber_name ?? "",
    gross: row.price as number,
    platformCut: row.platform_cut as number,
    shopCut: row.shop_cut as number,
    refunded: false,
  }));
  const batches = payouts.data.map((payout) => ({
    ...payout,
    rows: settled.data
      .filter((booking) => booking.payout_id === payout.id)
      .map((booking) => ({
        id: booking.id,
        paidAt: booking.paid_at as string,
        barberName: booking.services.barbers.name,
        ...splitPrice(booking.price, commissionPct(rates.data, booking.paid_at as string)),
        refunded: refunded.has(booking.id),
      })),
  }));
  const toDeduct = refunds.data
    .filter((refund) => !refund.recovered_payout_id)
    .reduce((sum, refund) => sum + refund.shop_clawback, 0);
  return { owed: owedRows, batches, toDeduct };
}

export default function ShopEarningsPage({ user }: { user: User }) {
  const profile = useProfile(user.id);
  const settings = usePlatformSettings();
  const earnings = useQuery({
    queryKey: ["shop-earnings", user.id],
    queryFn: () => fetchEarnings(user.id),
  });

  useEffect(() => {
    document.title = "Barberly 收入";
  }, []);

  if (profile.data && profile.data.role !== "shop") return <Navigate to="/shop" replace />;

  const money = (value: number) =>
    settings.data ? formatPrice(value, settings.data.currency) : "—";
  const error = profile.error ?? settings.error ?? earnings.error;
  const { owed = [], batches = [], toDeduct = 0 } = earnings.data ?? {};
  const all = [...owed, ...batches.flatMap((batch) => batch.rows)].filter((row) => !row.refunded);
  const month = taipeiDay(new Date().toISOString()).slice(0, 7);
  const periods = [
    ["本月 / This month", all.filter((row) => taipeiDay(row.paidAt).startsWith(month))],
    ["累計 / All time", all],
  ] as const;

  const bookingList = (rows: typeof owed) => (
    <ul className="mt-3 divide-y divide-border text-sm">
      {rows.map((row) => (
        <li key={row.id} className="flex flex-wrap justify-between gap-2 py-2">
          <span>
            {formatDay(row.paidAt)} 付款 · {row.barberName}
            {row.refunded && " · 已退款給顧客"}
          </span>
          <span>
            {money(row.gross)} − 抽成 {money(row.platformCut)} ={" "}
            <strong>{money(row.shopCut)}</strong>
          </span>
        </li>
      ))}
    </ul>
  );

  return (
    <ShopLayout>
      <h1 className="font-serif text-5xl font-medium tracking-[-0.045em]">收入 / Earnings</h1>
      <p className="text-sm text-muted-foreground">
        平台會分批結算並撥款給你 / We settle and pay out your earnings in batches.
      </p>
      {error && <p className="text-sm text-destructive">{errMessage(error)}</p>}

      {earnings.data && (
        <>
          <section className="grid gap-4 sm:grid-cols-2">
            {periods.map(([title, rows]) => {
              const total = sumSplits(rows);
              return (
                <div key={title} className={cardClass}>
                  <h2 className="text-sm text-muted-foreground">{title}</h2>
                  <p className="mt-1 text-2xl font-semibold">你的收入 {money(total.shopCut)}</p>
                  <p className="mt-1 text-sm">
                    {rows.length} 筆 · 總額 {money(total.gross)} · 平台抽成{" "}
                    {money(total.platformCut)}
                  </p>
                </div>
              );
            })}
          </section>

          {toDeduct > 0 && (
            <p className="text-sm text-destructive">
              已撥款的預約退款後，有 {money(toDeduct)} 會從之後的撥款扣回。
            </p>
          )}

          <section className={cardClass}>
            <h2 className={headingClass}>尚未撥款 / Owed</h2>
            <p className="mt-2 font-semibold">{money(sumSplits(owed).shopCut)}</p>
            {owed.length === 0 ? <p className="mt-2 text-sm">目前沒有。</p> : bookingList(owed)}
          </section>

          <section className="space-y-4">
            <h2 className={headingClass}>已納入撥款 / In a payout</h2>
            {batches.length === 0 && <p>目前沒有。</p>}
            {batches.map((batch) => (
              <article key={batch.id} className={cardClass}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold">{money(batch.shop_cut)}</h3>
                  <span className="rounded-full bg-secondary px-3 py-1 text-sm">
                    {payoutStatusText[batch.status] ?? batch.status}
                    {batch.marked_transferred_at && ` · ${formatDay(batch.marked_transferred_at)}`}
                  </span>
                </div>
                {batch.adjustment > 0 && (
                  <p className="mt-2 text-sm">已扣回先前退款 {money(batch.adjustment)}</p>
                )}
                {bookingList(batch.rows)}
              </article>
            ))}
          </section>
        </>
      )}
    </ShopLayout>
  );
}
