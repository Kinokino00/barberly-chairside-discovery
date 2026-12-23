import { supabase } from "@/integrations/supabase/client";

/** How long before the start a customer may still cancel and be refunded. */
const SELF_REFUND_HOURS = 24;

export function canSelfRefund(startsAt: string | null, now: number): boolean {
  return startsAt !== null && Date.parse(startsAt) - now >= SELF_REFUND_HOURS * 60 * 60 * 1000;
}

export async function refundBooking(bookingId: string): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const response = await fetch("/api/bookings/refund", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${data.session?.access_token ?? ""}`,
    },
    body: JSON.stringify({ booking_id: bookingId }),
  });
  if (response.ok) return;
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  throw new Error(body?.error ?? "退款沒有完成，請稍後再試");
}
