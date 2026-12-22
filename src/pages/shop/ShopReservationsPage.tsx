import { useQuery } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { useEffect } from "react";
import { Navigate } from "react-router-dom";

import { ShopLayout } from "@/components/shop/ShopLayout";
import { cardClass } from "@/components/shop/styles";
import { useProfile } from "@/hooks/use-profile";
import { usePlatformSettings } from "@/hooks/use-settings";
import { supabase } from "@/integrations/supabase/client";
import { formatDay, formatPrice, formatTime, paymentDeadline } from "@/lib/booking";

const statusText: Record<string, string> = {
  pending_payment: "待付款",
  paid: "已付款",
  cancelled: "已取消",
};

export default function ShopReservationsPage({ user }: { user: User }) {
  const profile = useProfile(user.id);
  const settings = usePlatformSettings();
  // Returns only bookings of this shop's barbers, with who booked them.
  const bookings = useQuery({
    queryKey: ["shop-bookings", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("shop_bookings");
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    document.title = "Barberly 預約清單";
  }, []);

  if (profile.data && profile.data.role !== "shop") return <Navigate to="/shop" replace />;

  const error = profile.error ?? settings.error ?? bookings.error;

  return (
    <ShopLayout>
      <h1 className="font-serif text-5xl font-medium tracking-[-0.045em]">預約清單 / Bookings</h1>
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {bookings.data?.length === 0 && <p>目前還沒有預約。</p>}
      {bookings.data?.map((booking) => (
        <article
          key={booking.id}
          className={`${cardClass} ${booking.status === "cancelled" ? "opacity-60" : ""}`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 className="text-lg font-semibold">
              {booking.starts_at && booking.ends_at
                ? `${formatDay(booking.starts_at)} ${formatTime(booking.starts_at)}–${formatTime(booking.ends_at)}`
                : "時段已釋出"}
            </h2>
            <span className="rounded-full bg-secondary px-3 py-1 text-sm">
              {statusText[booking.status] ?? booking.status}
            </span>
          </div>
          <p className="mt-2">
            {booking.barber_name} · {booking.service_name}
            {settings.data && ` · ${formatPrice(booking.price, settings.data.currency)}`}
          </p>
          <p className="mt-1 break-words text-sm text-muted-foreground">
            顧客：{booking.customer_name ?? booking.customer_email}
          </p>
          {booking.status === "pending_payment" && (
            <p className="mt-1 text-sm text-muted-foreground">
              付款期限 {formatDay(paymentDeadline(booking.created_at))}{" "}
              {formatTime(paymentDeadline(booking.created_at))}
            </p>
          )}
        </article>
      ))}
    </ShopLayout>
  );
}
