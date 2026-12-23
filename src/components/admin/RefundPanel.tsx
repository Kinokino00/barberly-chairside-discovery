import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { cardClass, headingClass, secondaryButtonClass } from "@/components/shop/styles";
import { supabase } from "@/integrations/supabase/client";
import { errMessage, formatDay } from "@/lib/booking";
import { refundBooking } from "@/lib/refund";

async function fetchRefundable() {
  const [bookings, refunds, payouts] = await Promise.all([
    supabase
      .from("bookings")
      .select("id, price, status, paid_at, payout_id, customer_id, services(name, barbers(name))")
      // Includes payments that arrived after a booking was cancelled.
      .not("stripe_payment_intent_id", "is", null)
      .order("created_at", { ascending: false }),
    supabase.from("refunds").select("booking_id, status"),
    supabase.from("payouts").select("id, status"),
  ]);
  if (bookings.error) throw bookings.error;
  if (refunds.error) throw refunds.error;
  if (payouts.error) throw payouts.error;

  const ids = [...new Set(bookings.data.map((b) => b.customer_id))];
  const customers = ids.length
    ? await supabase.from("profiles").select("id, display_name, email").in("id", ids)
    : { data: [], error: null };
  if (customers.error) throw customers.error;

  const names = new Map(customers.data.map((c) => [c.id, c.display_name ?? c.email ?? c.id]));
  const refundStatus = new Map(refunds.data.map((r) => [r.booking_id, r.status]));
  const payoutStatus = new Map(payouts.data.map((p) => [p.id, p.status]));
  return bookings.data.map((booking) => ({
    ...booking,
    customerName: names.get(booking.customer_id) ?? "",
    refundStatus: refundStatus.get(booking.id),
    payoutStatus: booking.payout_id ? payoutStatus.get(booking.payout_id) : undefined,
  }));
}

export function RefundPanel({ money }: { money: (value: number) => string }) {
  const queryClient = useQueryClient();
  const bookings = useQuery({ queryKey: ["refundable"], queryFn: fetchRefundable });
  const [busyId, setBusyId] = useState<string | null>(null);

  const refund = async (id: string, transferred: boolean) => {
    const warning = transferred ? "這筆已撥款給店家，店家那份會從下次撥款扣回。" : "";
    if (!window.confirm(`確定全額退款？退款後無法復原。${warning}`)) return;
    setBusyId(id);
    try {
      await refundBooking(id);
      toast.success("已退款");
    } catch (e) {
      toast.error(errMessage(e));
    }
    await Promise.all(
      ["refundable", "owed-bookings", "payouts", "shop-debts"].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
    setBusyId(null);
  };

  return (
    <section className={cardClass}>
      <h2 className={headingClass}>退款 / Refunds</h2>
      {bookings.error && <p className="text-sm text-destructive">{errMessage(bookings.error)}</p>}
      {bookings.data?.length === 0 && <p className="mt-3">還沒有付款紀錄。</p>}
      <ul className="mt-3 divide-y divide-border text-sm">
        {bookings.data?.map((booking) => (
          <li key={booking.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span>
              {booking.customerName} · {booking.services?.barbers?.name} · {booking.services?.name}{" "}
              · {money(booking.price)}
              <span className="block text-muted-foreground">
                {booking.paid_at
                  ? `${formatDay(booking.paid_at)} 付款`
                  : "預約取消後才收到款項，需要退款"}
                {booking.payoutStatus === "transferred" && " · 已撥款給店家"}
                {booking.payoutStatus === "pending_transfer" && " · 撥款中，先取消該批次才能退款"}
              </span>
            </span>
            {booking.refundStatus === "done" ? (
              <span className="rounded-full bg-secondary px-3 py-1">已退款</span>
            ) : (
              <button
                type="button"
                disabled={busyId !== null || booking.payoutStatus === "pending_transfer"}
                onClick={() => refund(booking.id, booking.payoutStatus === "transferred")}
                className={secondaryButtonClass}
              >
                {busyId === booking.id
                  ? "退款中…"
                  : booking.refundStatus === "pending"
                    ? "重試退款"
                    : "全額退款"}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
