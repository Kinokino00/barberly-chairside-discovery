import Stripe from "stripe";

import { supabaseAdmin } from "../_supabaseAdmin.js";

const received = () => Response.json({ received: true });

/** The only place a booking becomes paid. */
export async function POST(request: Request): Promise<Response> {
  const stripe = new Stripe(process.env["STRIPE_SECRET_KEY"]!);
  // The signature covers the exact bytes Stripe sent, so read the body as text.
  const payload = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      payload,
      request.headers.get("stripe-signature") ?? "",
      process.env["STRIPE_WEBHOOK_SECRET"]!,
    );
  } catch {
    return Response.json({ error: "signature verification failed" }, { status: 400 });
  }

  if (event.type !== "checkout.session.completed") return received();
  const session = event.data.object;
  if (session.payment_status !== "paid") return received();

  // This Stripe sandbox is shared with another site, whose payments have no booking id.
  const bookingId = session.metadata?.["booking_id"];
  if (!bookingId) return received();

  const paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : null;
  const db = supabaseAdmin();
  // Matching on the status makes a re-delivered event do nothing.
  const { data: flipped, error } = await db
    .from("bookings")
    .update({
      status: "paid",
      paid_at: new Date().toISOString(),
      stripe_payment_intent_id: paymentIntent,
    })
    .eq("id", bookingId)
    .eq("status", "pending_payment")
    .select("id");
  // A failure must not be acknowledged, or Stripe stops retrying and the payment is lost.
  if (error) {
    console.error("Could not mark booking paid", bookingId, error.message);
    return Response.json({ error: "database update failed" }, { status: 500 });
  }

  if (flipped.length === 0) {
    // Money arrived for a booking that is cancelled, or already paid by another payment.
    // Keep the payment id on a cancelled booking so that it can be refunded by hand.
    console.error("Payment needs a manual check", bookingId, paymentIntent);
    const { error: noteError } = await db
      .from("bookings")
      .update({ stripe_payment_intent_id: paymentIntent })
      .eq("id", bookingId)
      .eq("status", "cancelled")
      .is("stripe_payment_intent_id", null);
    if (noteError) return Response.json({ error: "database update failed" }, { status: 500 });
  }

  return received();
}
