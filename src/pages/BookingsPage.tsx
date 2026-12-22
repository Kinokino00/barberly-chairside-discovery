import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { cardClass, primaryButtonClass, secondaryButtonClass } from "@/components/shop/styles";
import { SiteHeader } from "@/components/SiteHeader";
import { useProfile } from "@/hooks/use-profile";
import { usePlatformSettings } from "@/hooks/use-settings";
import { supabase } from "@/integrations/supabase/client";
import { errMessage, formatDay, formatPrice, formatTime, paymentDeadline } from "@/lib/booking";
import { payForBooking } from "@/lib/checkout";

const statusText: Record<string, string> = {
  pending_payment: "待付款 / Pending payment",
  paid: "已付款 / Paid",
  cancelled: "已取消 / Cancelled",
};

export default function BookingsPage({ user }: { user: User }) {
  const queryClient = useQueryClient();
  const { data: profile } = useProfile(user.id);
  const settings = usePlatformSettings();
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const [payingId, setPayingId] = useState<string | null>(null);

  const bookings = useQuery({
    queryKey: ["my-bookings", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings_with_start")
        .select(
          "id, status, price, created_at, starts_at, ends_at, services(name, barbers(id, name))",
        )
        // A shop can also read bookings of its own barbers; this page lists only mine.
        .eq("customer_id", user.id)
        // Cancelled bookings hold no slots, so they have no start time and sort last.
        .order("starts_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    document.title = "Barberly 我的預約";
  }, []);

  const cancel = async (id: string) => {
    if (!window.confirm("確定要取消這筆預約？")) return;
    setCancellingId(id);
    // A database trigger frees the held slots.
    const { error } = await supabase.from("bookings").update({ status: "cancelled" }).eq("id", id);
    setCancellingId(null);
    if (error) {
      toast.error(errMessage(error));
      return;
    }
    toast.success("已取消");
    await queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
    await queryClient.invalidateQueries({ queryKey: ["availability"] });
  };

  const pay = async (id: string) => {
    setPayingId(id);
    try {
      await payForBooking(id);
    } catch (e) {
      setPayingId(null);
      toast.error(errMessage(e));
    }
  };

  // Coming back from Stripe with the browser's Back button can restore the page as it was left.
  useEffect(() => {
    const reset = () => setPayingId(null);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  const error = bookings.error ?? settings.error;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader role={profile?.role} />
      <main className="mx-auto max-w-3xl space-y-4 px-5 py-10">
        <h1 className="font-serif text-5xl font-medium tracking-[-0.045em]">我的預約</h1>
        {error && <p className="text-sm text-destructive">{error.message}</p>}
        {bookings.data?.length === 0 && (
          <p>
            還沒有預約。
            <Link to="/barbers" className="font-medium underline">
              去找理髮師
            </Link>
          </p>
        )}
        {bookings.data?.map((booking) => (
          <article key={booking.id} className={cardClass}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">
                  {booking.services?.barbers?.name} · {booking.services?.name}
                </h2>
                <p className="mt-1">
                  {booking.starts_at && booking.ends_at
                    ? `${formatDay(booking.starts_at)} ${formatTime(booking.starts_at)}–${formatTime(booking.ends_at)}（台北時間）`
                    : "時段已釋出"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {settings.data &&
                    booking.price !== null &&
                    formatPrice(booking.price, settings.data.currency)}
                  {" · "}
                  {statusText[booking.status ?? ""] ?? booking.status}
                </p>
                {booking.status === "pending_payment" && booking.created_at && (
                  <p className="mt-1 text-sm text-destructive">
                    {formatDay(paymentDeadline(booking.created_at))}{" "}
                    {formatTime(paymentDeadline(booking.created_at))} 前未付款會自動取消
                  </p>
                )}
              </div>
              {booking.status === "pending_payment" && booking.id && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={payingId !== null}
                    onClick={() => pay(booking.id as string)}
                    className={primaryButtonClass}
                  >
                    {payingId === booking.id ? "前往付款…" : "付款"}
                  </button>
                  <button
                    type="button"
                    disabled={cancellingId === booking.id}
                    onClick={() => cancel(booking.id as string)}
                    className={secondaryButtonClass}
                  >
                    取消預約
                  </button>
                </div>
              )}
            </div>
          </article>
        ))}
      </main>
    </div>
  );
}
