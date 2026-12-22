import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { cardClass, primaryButtonClass } from "@/components/shop/styles";
import { SiteHeader } from "@/components/SiteHeader";
import { useProfile } from "@/hooks/use-profile";
import { supabase } from "@/integrations/supabase/client";

/** Where Stripe sends the customer back. It only reads: the webhook marks the booking paid. */
export default function BookingSuccessPage({ user }: { user: User }) {
  const [params] = useSearchParams();
  const bookingId = params.get("booking_id") ?? "";
  const queryClient = useQueryClient();
  const { data: profile } = useProfile(user.id);

  const booking = useQuery({
    queryKey: ["booking-status", bookingId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select("status")
        .eq("id", bookingId)
        .eq("customer_id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    refetchInterval: (query) => (query.state.data?.status === "pending_payment" ? 1500 : false),
  });
  const status = booking.data?.status;

  useEffect(() => {
    document.title = "Barberly 付款結果";
  }, []);

  useEffect(() => {
    if (status === "paid") void queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
  }, [status, queryClient]);

  const message = booking.error
    ? booking.error.message
    : status === "paid"
      ? "預約成功！款項已收到。"
      : status === "pending_payment"
        ? "付款處理中… 如果超過一分鐘沒有變化，請到「我的預約」查看。"
        : status === "cancelled"
          ? "這筆預約已經取消。如果你已被扣款，請聯絡店家處理退款。"
          : booking.isPending
            ? "讀取中…"
            : "找不到這筆預約。";

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader role={profile?.role} />
      <main className="mx-auto max-w-xl px-5 py-10">
        <article className={cardClass}>
          <p role="status" className="text-lg font-semibold">
            {message}
          </p>
          <Link to="/bookings" className={`mt-4 inline-block ${primaryButtonClass}`}>
            我的預約
          </Link>
        </article>
      </main>
    </div>
  );
}
