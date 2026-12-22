import Stripe from "stripe";

import { checkoutExpiresAt, stripeAmount } from "../_payment.js";
import { supabaseAdmin } from "../_supabaseAdmin.js";

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Opens a Stripe Checkout page for one of the signed-in customer's unpaid bookings. */
export async function POST(request: Request): Promise<Response> {
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return fail("請先登入", 401);

  const db = supabaseAdmin();
  const { data: auth } = await db.auth.getUser(token);
  if (!auth.user) return fail("請重新登入", 401);

  const body = (await request.json().catch(() => null)) as { booking_id?: unknown } | null;
  if (typeof body?.booking_id !== "string") return fail("缺少預約編號", 400);

  // The price comes from the booking's snapshot, never from the browser.
  const { data: booking, error } = await db
    .from("bookings_with_start")
    .select("id, customer_id, status, price, created_at, starts_at, service_id")
    .eq("id", body.booking_id)
    .eq("customer_id", auth.user.id)
    .maybeSingle();
  if (error) throw error;
  if (!booking || booking.status !== "pending_payment") return fail("這筆預約不能付款", 400);
  if (!booking.starts_at || Date.parse(booking.starts_at) <= Date.now()) {
    return fail("預約時間已經過了", 400);
  }
  const expiresAt = checkoutExpiresAt(booking.created_at, Date.now());
  if (!expiresAt) return fail("付款期限快到了，請取消後重新預約", 400);

  const [{ data: service }, { data: settings }] = await Promise.all([
    db.from("services").select("name, barbers(name)").eq("id", booking.service_id).single(),
    db.from("platform_settings").select("currency").single(),
  ]);
  if (!service || !settings) throw new Error("Service or platform settings not found.");

  const barber = Array.isArray(service.barbers) ? service.barbers[0] : service.barbers;
  const origin = new URL(request.url, `https://${request.headers.get("host")}`).origin;
  const stripe = new Stripe(process.env["STRIPE_SECRET_KEY"]!);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    allowed_payment_method_types: ["card"],
    line_items: [
      {
        price_data: {
          currency: settings.currency,
          product_data: { name: `${service.name} @ ${barber?.name ?? "Barberly"}` },
          unit_amount: stripeAmount(booking.price, settings.currency),
        },
        quantity: 1,
      },
    ],
    metadata: { booking_id: booking.id, customer_id: booking.customer_id },
    client_reference_id: booking.id,
    expires_at: expiresAt,
    success_url: `${origin}/bookings/success?booking_id=${booking.id}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/bookings`,
  });

  return Response.json({ url: session.url });
}
