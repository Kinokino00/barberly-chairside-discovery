import { supabase } from "@/integrations/supabase/client";

/** Sends the signed-in customer to Stripe Checkout for an unpaid booking. */
export async function payForBooking(bookingId: string): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const response = await fetch("/api/bookings/checkout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${data.session?.access_token ?? ""}`,
    },
    body: JSON.stringify({ booking_id: bookingId }),
  });
  const body = (await response.json().catch(() => null)) as {
    url?: string;
    error?: string;
  } | null;
  if (!response.ok || !body?.url) throw new Error(body?.error ?? "無法開啟付款頁，請稍後再試");
  window.location.assign(body.url);
}
