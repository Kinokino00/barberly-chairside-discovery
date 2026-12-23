import Stripe from "stripe";

import { stripeAmount } from "../_payment.js";
import { supabaseAdmin } from "../_supabaseAdmin.js";

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Refunds a booking in full. The database decides who may, and holds the booking meanwhile. */
export async function POST(request: Request): Promise<Response> {
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return fail("請先登入", 401);

  const db = supabaseAdmin();
  const { data: auth } = await db.auth.getUser(token);
  if (!auth.user) return fail("請重新登入", 401);

  const body = (await request.json().catch(() => null)) as { booking_id?: unknown } | null;
  if (typeof body?.booking_id !== "string") return fail("缺少預約編號", 400);
  const bookingId = body.booking_id;

  const { data: settings, error: settingsError } = await db
    .from("platform_settings")
    .select("currency")
    .single();
  if (settingsError) throw settingsError;

  const { data: started, error: beginError } = await db
    .rpc("begin_refund", { p_booking_id: bookingId, p_actor: auth.user.id })
    .single();
  // P0001 is a refusal written for the user; anything else is a fault.
  if (beginError?.code === "P0001") return fail(beginError.message, 400);
  if (beginError) throw beginError;
  const { payment_intent: paymentIntent, amount } = started as {
    payment_intent: string;
    amount: number;
  };

  const stripe = new Stripe(process.env["STRIPE_SECRET_KEY"]!);
  let refundId: string;
  try {
    // An earlier attempt, or the Stripe dashboard, may already have returned the money.
    const { data: earlier } = await stripe.refunds.list({
      payment_intent: paymentIntent,
      limit: 100,
    });
    const live = earlier.filter((r) => r.status === "succeeded" || r.status === "pending");
    const returned = live.reduce((sum, r) => sum + r.amount, 0);
    if (live[0] && returned >= stripeAmount(amount, settings.currency)) {
      refundId = live[0].id;
    } else {
      // With no amount, Stripe returns whatever has not been refunded yet.
      const refund = await stripe.refunds.create({ payment_intent: paymentIntent });
      if (refund.status !== "succeeded" && refund.status !== "pending") {
        await db.rpc("abort_refund", { p_booking_id: bookingId });
        return fail("Stripe 沒有接受這筆退款，請到 Stripe 後台查看", 502);
      }
      refundId = refund.id;
    }
  } catch (error) {
    console.error("Refund failed", bookingId, error);
    // Release the booking only when Stripe clearly refused. After a lost connection the money
    // may have moved, so the booking stays held until the refund is retried.
    if (error instanceof Stripe.errors.StripeInvalidRequestError) {
      await db.rpc("abort_refund", { p_booking_id: bookingId });
    }
    return fail("退款沒有完成，請稍後再試", 502);
  }

  const { error: finishError } = await db.rpc("finish_refund", {
    p_booking_id: bookingId,
    p_stripe_refund_id: refundId,
  });
  if (finishError) {
    console.error("Refunded but not recorded", bookingId, refundId, finishError.message);
    return fail("款項已退回，但紀錄沒有更新，請再按一次退款", 500);
  }
  return Response.json({ refunded: true });
}
